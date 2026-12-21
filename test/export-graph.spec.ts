import { env } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';
import { handleExport } from '../src/commands/export';
import { listDateKeys } from '../src/services/daily';
import { SESSION_TAGS } from '../src/constants/messages';

const HOUR = 60 * 60 * 1000;

/** 기간 내 매일 모든 카테고리에 기록을 넣고 /export graph 실행 */
async function exportGraph(team: string, startDate: string, endDate: string) {
	await Promise.all(
		listDateKeys(startDate, endDate).map((date) => {
			const start = Date.parse(`${date}T10:00:00+09:00`);
			const sessions = SESSION_TAGS.map((t) => ({ userId: 'U', start, end: start + 1.5 * HOUR, duration: 1.5 * HOUR, tag: t.value }));
			return env.STUDY_KV.put(`${team}:sessions:${date}`, JSON.stringify(sessions));
		})
	);
	const res = await handleExport(env, team, 'U', 'C', `graph ${startDate.slice(2)} ${endDate.slice(2)}`);
	return (await res.json()) as { text?: string; blocks?: Array<{ type: string; image_url?: string }> };
}

describe('/export graph 이미지 URL (Slack 제한 3000자)', () => {
	it('한 달 내내 모든 카테고리를 써도 제한 안에 들어간다', async () => {
		const json = await exportGraph('T_GRAPH', '2026-10-01', '2026-10-31');
		const url = json.blocks?.find((b) => b.type === 'image')?.image_url ?? '';
		expect(url).toMatch(/^https:\/\/quickchart\.io\/chart\?/);
		expect(url.length).toBeLessThanOrEqual(3000);
	});

	it('기간이 너무 길면 거부될 응답 대신 안내를 보낸다', async () => {
		const json = await exportGraph('T_LONG', '2026-01-01', '2026-06-30');
		expect(json.blocks).toBeUndefined();
		expect(json.text).toContain('기간');
	});
});
