import { env, SELF } from 'cloudflare:test';
import { describe, it, expect, beforeEach } from 'vitest';
import { issueApiToken, createConnectCode } from '../src/api/auth';
import { getTodayKey } from '../src/utils/date';

const TEAM = 'T_API';
const USER = 'U_API';

function callApi(path: string, token: string | null, body?: unknown) {
	return SELF.fetch(`https://example.com${path}`, {
		method: body === undefined ? 'GET' : 'POST',
		headers: {
			...(token ? { Authorization: `Bearer ${token}` } : {}),
			...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
		},
		body: body === undefined ? undefined : JSON.stringify(body),
	});
}

function slackStart(channelId: string, channelName: string) {
	const body = new FormData();
	body.set('command', '/start');
	body.set('user_id', USER);
	body.set('team_id', TEAM);
	body.set('channel_id', channelId);
	body.set('channel_name', channelName);
	body.set('text', '');
	return SELF.fetch('https://example.com/slack/commands', { method: 'POST', body });
}

async function getJson(res: Response) {
	return (await res.json()) as Record<string, any>;
}

describe('extension API', () => {
	let token: string;

	beforeEach(async () => {
		await env.STUDY_KV.delete(`${TEAM}:checkin:${USER}`);
		await env.STUDY_KV.delete(`${TEAM}:lastChannel:${USER}`);
		await env.STUDY_KV.delete(`${TEAM}:recentChannels:${USER}`);
		token = await issueApiToken(env, TEAM, USER);
	});

	it('토큰이 없거나 틀리면 401', async () => {
		expect((await callApi('/api/session', null)).status).toBe(401);
		expect((await callApi('/api/session', 'ff_wrong')).status).toBe(401);
	});

	it('발급 시 저장한 워크스페이스 / 사용자 이름을 돌려준다', async () => {
		const named = await issueApiToken(env, TEAM, USER, { teamName: '모각코 스터디', userName: '수연' });
		const json = await getJson(await callApi('/api/session', named));
		expect(json.workspace).toEqual({ id: TEAM, name: '모각코 스터디' });
		expect(json.user).toEqual({ id: USER, name: '수연' });
	});

	it('재발급하면 이전 토큰은 무효화된다', async () => {
		const next = await issueApiToken(env, TEAM, USER);
		expect((await callApi('/api/session', token)).status).toBe(401);
		expect((await callApi('/api/session', next)).status).toBe(200);
	});

	it('GET /api/session — 쉬는 중 상태 + 카테고리 목록', async () => {
		const json = await getJson(await callApi('/api/session', token));
		expect(json.ok).toBe(true);
		expect(json.session.state).toBe('idle');
		expect(json.workspace).toEqual({ id: TEAM, name: TEAM });
		expect(json.channels).toEqual([]);
		expect(json.defaultChannelId).toBeNull();
		expect(json.tags.length).toBeGreaterThan(0);
	});

	it('start → pause → resume 흐름이 KV checkin에 반영된다', async () => {
		const started = await getJson(await callApi('/api/session/start', token, { label: '알고리즘', tag: 'study' }));
		expect(started.session.state).toBe('focusing');

		const stored = JSON.parse((await env.STUDY_KV.get(`${TEAM}:checkin:${USER}`))!);
		expect(stored.label).toBe('알고리즘');
		expect(stored.tag).toBe('study');

		const again = await callApi('/api/session/start', token, {});
		expect(again.status).toBe(409);

		const paused = await getJson(await callApi('/api/session/pause', token, {}));
		expect(paused.session.state).toBe('paused');

		const resumed = await getJson(await callApi('/api/session/resume', token, {}));
		expect(resumed.session.state).toBe('focusing');
	});

	it('알 수 없는 카테고리는 무시한다', async () => {
		await callApi('/api/session/start', token, { tag: 'hacking' });
		const stored = JSON.parse((await env.STUDY_KV.get(`${TEAM}:checkin:${USER}`))!);
		expect(stored.tag).toBeUndefined();
	});

	it('취미 카테고리로 시작할 수 있다', async () => {
		const json = await getJson(await callApi('/api/session', token));
		expect(json.tags).toContainEqual({ value: 'hobby', label: '취미' });
		await callApi('/api/session/start', token, { tag: 'hobby' });
		const stored = JSON.parse((await env.STUDY_KV.get(`${TEAM}:checkin:${USER}`))!);
		expect(stored.tag).toBe('hobby');
	});

	it('마지막 /start 채널이 있으면 그 채널을 세션에 연결한다', async () => {
		await env.STUDY_KV.put(`${TEAM}:lastChannel:${USER}`, 'C_LAST');
		await callApi('/api/session/start', token, {});
		const stored = JSON.parse((await env.STUDY_KV.get(`${TEAM}:checkin:${USER}`))!);
		expect(stored.channelId).toBe('C_LAST');
	});

	it('/start 한 채널이 이름과 함께 최근 채널 목록에 쌓이고, 마지막 채널이 기본값이 된다', async () => {
		await slackStart('C_STUDY', 'study-room');
		await env.STUDY_KV.delete(`${TEAM}:checkin:${USER}`);
		await slackStart('C_SIDE', 'side-project');
		await env.STUDY_KV.delete(`${TEAM}:checkin:${USER}`);

		const json = await getJson(await callApi('/api/session', token));
		expect(json.channels).toEqual([
			{ id: 'C_SIDE', name: '#side-project' },
			{ id: 'C_STUDY', name: '#study-room' },
		]);
		expect(json.defaultChannelId).toBe('C_SIDE');
	});

	it('고른 채널로 시작하면 그 채널이 세션에 연결된다', async () => {
		await slackStart('C_STUDY', 'study-room');
		await slackStart('C_SIDE', 'side-project');
		await env.STUDY_KV.delete(`${TEAM}:checkin:${USER}`);

		await callApi('/api/session/start', token, { channelId: 'C_STUDY' });
		const stored = JSON.parse((await env.STUDY_KV.get(`${TEAM}:checkin:${USER}`))!);
		expect(stored.channelId).toBe('C_STUDY');
	});

	it('channelId: null 이면 채널 없이 기록만 한다', async () => {
		await slackStart('C_STUDY', 'study-room');
		await env.STUDY_KV.delete(`${TEAM}:checkin:${USER}`);

		await callApi('/api/session/start', token, { channelId: null });
		const stored = JSON.parse((await env.STUDY_KV.get(`${TEAM}:checkin:${USER}`))!);
		expect(stored.channelId).toBeUndefined();
	});

	it('/start 한 적 없는 채널은 고를 수 없다', async () => {
		const res = await callApi('/api/session/start', token, { channelId: 'C_RANDOM' });
		expect(res.status).toBe(400);
		expect(await env.STUDY_KV.get(`${TEAM}:checkin:${USER}`)).toBeNull();
	});

	it('임계값 초과 종료는 needsConfirm → confirm 시 기록', async () => {
		await env.STUDY_KV.put(`${TEAM}:checkin:${USER}`, JSON.stringify({ time: Date.now() - 7 * 60 * 60 * 1000 }));

		const first = await getJson(await callApi('/api/session/end', token, {}));
		expect(first.needsConfirm).toBe(true);
		expect(await env.STUDY_KV.get(`${TEAM}:checkin:${USER}`)).toBeTruthy();

		const confirmed = await getJson(await callApi('/api/session/end', token, { confirm: true }));
		expect(confirmed.ok).toBe(true);
		expect(confirmed.session.state).toBe('idle');
		expect(await env.STUDY_KV.get(`${TEAM}:checkin:${USER}`)).toBeNull();
	});

	it('직접 입력한 시간으로 종료 기록', async () => {
		await env.STUDY_KV.put(`${TEAM}:checkin:${USER}`, JSON.stringify({ time: Date.now() - 7 * 60 * 60 * 1000 }));

		const res = await getJson(await callApi('/api/session/end', token, { duration: 90 * 60 * 1000 }));
		expect(res.ok).toBe(true);
		expect(res.duration).toBe(90 * 60 * 1000);
	});

	it('진행 중인 세션 없이 pause/end 하면 409', async () => {
		expect((await callApi('/api/session/pause', token, {})).status).toBe(409);
		expect((await callApi('/api/session/end', token, {})).status).toBe(409);
	});

	it('연결 링크 코드 → 토큰 (한 번만, 이전 토큰은 무효화)', async () => {
		const code = await createConnectCode(env, TEAM, USER, { teamName: '모각코 스터디', userName: '수연' });

		const connected = await getJson(await callApi('/api/connect', null, { code }));
		expect(connected.ok).toBe(true);
		expect(connected.token).toMatch(/^ff_/);
		expect(connected.workspace).toEqual({ id: TEAM, name: '모각코 스터디' });
		expect(connected.session.state).toBe('idle');

		expect((await callApi('/api/session', connected.token)).status).toBe(200);
		expect((await callApi('/api/session', token)).status).toBe(401);

		expect((await callApi('/api/connect', null, { code })).status).toBe(400);
		expect((await callApi('/api/connect', null, { code: 'nope' })).status).toBe(400);
	});

	it('GET /extension/connect — 연결 페이지', async () => {
		const res = await SELF.fetch('https://example.com/extension/connect');
		expect(res.status).toBe(200);
		expect(await res.text()).toContain('ff-connect-status');
	});

	it('익스텐션 오리진 preflight에 CORS 헤더를 준다', async () => {
		const res = await SELF.fetch('https://example.com/api/session', {
			method: 'OPTIONS',
			headers: { Origin: 'chrome-extension://abc', 'Access-Control-Request-Method': 'POST' },
		});
		expect(res.status).toBe(204);
		expect(res.headers.get('Access-Control-Allow-Origin')).toBe('chrome-extension://abc');
	});

	describe('대시보드', () => {
		const OTHER = 'U_API_OTHER';

		beforeEach(async () => {
			await env.STUDY_KV.delete(`${TEAM}:checkin:${OTHER}`);
			await env.STUDY_KV.delete(`${TEAM}:goal:${USER}`);
		});

		it('GET /api/team — 오늘 집중한 팀원 상태, 집중 중이 먼저', async () => {
			const todayKey = getTodayKey();
			await env.STUDY_KV.put(`${TEAM}:today:${todayKey}`, JSON.stringify([USER, OTHER]));
			await env.STUDY_KV.put(`${TEAM}:checkin:${OTHER}`, JSON.stringify({ time: Date.now() - 60_000, label: '비밀 계획', tag: 'study' }));

			const json = await getJson(await callApi('/api/team', token));
			expect(json.members.map((m: any) => [m.id, m.state, m.isMe])).toEqual([
				[OTHER, 'focusing', false],
				[USER, 'idle', true],
			]);
			expect(json.members[0].tag).toBe('study');
			expect(json.members[0].label).toBeUndefined();
		});

		it('GET /api/stats — 날짜별 합계와 목표', async () => {
			const todayKey = getTodayKey();
			const sessions = [
				{ userId: USER, start: 0, end: 0, duration: 30 * 60_000, tag: 'study' },
				{ userId: OTHER, start: 0, end: 0, duration: 99 * 60_000 },
			];
			await env.STUDY_KV.put(`${TEAM}:sessions:${todayKey}`, JSON.stringify(sessions));
			await getJson(await callApi('/api/goal', token, { hours: 40 }));

			const json = await getJson(await callApi('/api/stats', token));
			expect(json.month).toBe(todayKey.slice(0, 7));
			expect(json.days.find((d: any) => d.date === todayKey).ms).toBe(30 * 60_000);
			expect(json.totalMs).toBeGreaterThanOrEqual(30 * 60_000);
			expect(json.byTag.study).toBeGreaterThanOrEqual(30 * 60_000);
			expect(json.goalMs).toBe(40 * 60 * 60_000);

			expect((await callApi('/api/stats?month=2026-13', token)).status).toBe(400);
		});

		it('POST /api/goal — 0이면 해제, 잘못된 값은 400', async () => {
			await callApi('/api/goal', token, { hours: 10 });
			expect((await getJson(await callApi('/api/goal', token, { hours: 0 }))).goalMs).toBeNull();
			expect(await env.STUDY_KV.get(`${TEAM}:goal:${USER}`)).toBeNull();
			expect((await callApi('/api/goal', token, { hours: -1 })).status).toBe(400);
		});

		it('POST /api/session/update — 진행 중 세션의 카테고리·계획 수정', async () => {
			expect((await callApi('/api/session/update', token, { tag: 'study' })).status).toBe(409);

			await callApi('/api/session/start', token, { label: '처음 계획', channelId: null });
			const updated = await getJson(await callApi('/api/session/update', token, { tag: 'reading', label: '바뀐 계획' }));
			expect(updated.session.tag).toBe('reading');
			expect(updated.session.label).toBe('바뀐 계획');
			expect((await callApi('/api/session/update', token, { tag: 'hacking' })).status).toBe(400);
		});
	});
});
