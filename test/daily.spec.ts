import { env, SELF } from 'cloudflare:test';
import { describe, it, expect, beforeAll } from 'vitest';
import { listDateKeys, readDailySessions } from '../src/services/daily';
import { getUserMonthTotal, getWeekTotalForDate, generateReportText } from '../src/services/session';
import { handleExport } from '../src/commands/export';
import { getTodayKey } from '../src/utils/date';

const TEAM = 'T_DAILY';
const USER = 'U_DAILY';
const HOUR = 60 * 60 * 1000;

function session(date: string, hours: number, userId = USER, tag?: string) {
	const start = Date.parse(`${date}T10:00:00+09:00`);
	return { userId, start, end: start + hours * HOUR, duration: hours * HOUR, ...(tag ? { tag } : {}) };
}

/** 읽기마다 지연을 주고 동시에 진행 중인 최대 개수를 세는 KV */
function slowEnv() {
	const stats = { reads: 0, active: 0, maxActive: 0 };
	const STUDY_KV = {
		async get(key: string) {
			stats.reads++;
			stats.active++;
			stats.maxActive = Math.max(stats.maxActive, stats.active);
			await new Promise((r) => setTimeout(r, 5));
			stats.active--;
			return env.STUDY_KV.get(key);
		},
	};
	return { env: { ...env, STUDY_KV } as unknown as Env, stats };
}

beforeAll(async () => {
	const put = (date: string, sessions: unknown[]) => env.STUDY_KV.put(`${TEAM}:sessions:${date}`, JSON.stringify(sessions));
	await put('2026-09-30', [session('2026-09-30', 5)]);
	await put('2026-10-01', [session('2026-10-01', 1), session('2026-10-01', 4, 'U_OTHER')]);
	await put('2026-10-31', [session('2026-10-31', 2)]);
	await put('2026-11-01', [session('2026-11-01', 3)]);
});

describe('daily KV 읽기', () => {
	it('listDateKeys: 양 끝 날짜를 포함하고 월 경계를 넘는다', () => {
		expect(listDateKeys('2026-10-30', '2026-11-01')).toEqual(['2026-10-30', '2026-10-31', '2026-11-01']);
		expect(listDateKeys('2026-10-02', '2026-10-01')).toEqual([]);
	});

	it('한 달치를 병렬로 읽고 날짜순으로 돌려준다', async () => {
		const { env: slow, stats } = slowEnv();
		const days = await readDailySessions(slow, TEAM, '2026-10-01', '2026-10-31');
		expect(stats.reads).toBe(31);
		expect(stats.maxActive).toBe(31);
		expect(days.map((d) => d.date)).toEqual(listDateKeys('2026-10-01', '2026-10-31'));
		expect(days[0].items).toHaveLength(2);
		expect(days[1].items).toEqual([]);
	});

	it('/export graph, /report, 월 누적도 병렬로 읽는다', async () => {
		const runs = [
			(e: Env) => handleExport(e, TEAM, USER, 'C', 'graph 26-10-01 26-10-31'),
			(e: Env) => generateReportText(e, TEAM, '2026-10-01', '2026-10-31', '10월'),
			(e: Env) => getUserMonthTotal(e, TEAM, USER),
		];
		for (const run of runs) {
			const { env: slow, stats } = slowEnv();
			await run(slow);
			expect(stats.maxActive).toBeGreaterThanOrEqual(28);
		}
	});
});

describe('결과는 그대로', () => {
	it('/export graph: 본인 기록만, 기간 안에서만 합산한다', async () => {
		const body = new FormData();
		body.set('command', '/export');
		body.set('user_id', USER);
		body.set('team_id', TEAM);
		body.set('channel_id', 'C');
		body.set('text', 'graph 26-10-01 26-10-31');
		const res = await SELF.fetch('https://example.com/slack/commands', { method: 'POST', body });
		const text = JSON.stringify(await res.json());
		expect(text).toContain('총 2개 세션');
		expect(text).toContain('합계 3시간');
	});

	it('getWeekTotalForDate: 월~일 범위만 합산한다', async () => {
		// 2026-10-26(월) ~ 11-01(일)
		expect(await getWeekTotalForDate(env, TEAM, USER, Date.parse('2026-10-31T10:00:00+09:00'))).toBe(5 * HOUR);
	});

	it('getUserMonthTotal: 오늘 기록이 이번 달에 포함된다', async () => {
		const today = getTodayKey();
		await env.STUDY_KV.put(`T_MONTH:sessions:${today}`, JSON.stringify([session(today, 1), session(today, 2, 'U_OTHER')]));
		expect(await getUserMonthTotal(env, 'T_MONTH', USER)).toBe(HOUR);
	});
});
