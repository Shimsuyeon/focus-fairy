import { env, SELF } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';
import { issueApiToken } from '../src/api/auth';
import { parseReadingLabel, formatReadingLabel } from '../src/services/books';
import { getDateKey } from '../src/utils/date';
import type { Session } from '../src/types';

const TEAM = 'T_READING';
const DAY = 24 * 60 * 60 * 1000;

function callApi(path: string, token: string, body?: unknown) {
	return SELF.fetch(`https://example.com${path}`, {
		method: body === undefined ? 'GET' : 'POST',
		headers: {
			Authorization: `Bearer ${token}`,
			...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
		},
		body: body === undefined ? undefined : JSON.stringify(body),
	});
}

async function call(path: string, token: string, body?: unknown) {
	return (await (await callApi(path, token, body)).json()) as Record<string, any>;
}

async function mySessions(userId: string): Promise<Session[]> {
	const raw = await env.STUDY_KV.get(`${TEAM}:sessions:${getDateKey(Date.now())}`);
	return (JSON.parse(raw || '[]') as Session[]).filter((s) => s.userId === userId);
}

describe('독서 라벨', () => {
	it('"제목 p쪽 [완독]" 과 비슷한 표기를 읽는다', () => {
		expect(parseReadingLabel('수레바퀴 아래에서 p86')).toEqual({ title: '수레바퀴 아래에서', page: 86 });
		expect(parseReadingLabel('심판 p317 완독')).toEqual({ title: '심판', page: 317, finished: true });
		expect(parseReadingLabel('데미안 120쪽')).toEqual({ title: '데미안', page: 120 });
		expect(parseReadingLabel('데미안 p.12')).toEqual({ title: '데미안', page: 12 });
		expect(parseReadingLabel('젊은 베르테르의 슬픔')).toEqual({ title: '젊은 베르테르의 슬픔' });
		expect(parseReadingLabel('')).toBeNull();
	});

	it('p 없는 숫자는 아는 책일 때만 쪽수', () => {
		expect(parseReadingLabel('이펙티브 타입스크립트 아이템 15')).toEqual({ title: '이펙티브 타입스크립트 아이템 15' });
		expect(parseReadingLabel('수레바퀴 아래에서 130', ['수레바퀴 아래에서'])).toEqual({ title: '수레바퀴 아래에서', page: 130 });
	});

	it('라벨 만들기', () => {
		expect(formatReadingLabel('심판', 176)).toBe('심판 p176');
		expect(formatReadingLabel('심판', 317, true)).toBe('심판 p317 완독');
		expect(formatReadingLabel('심판')).toBe('심판');
	});
});

describe('책 목록', () => {
	it('처음 열면 지난 독서 기록에서 책 목록을 만든다', async () => {
		const user = 'U_BOOT';
		const now = Date.now();
		const session = (daysAgo: number, label: string, tag = 'reading'): Session => {
			const end = now - daysAgo * DAY;
			return { userId: user, start: end - 15 * 60_000, end, duration: 15 * 60_000, label, tag };
		};
		const days: Record<number, Session[]> = {
			9: [session(9, '수레바퀴 아래에서 p86'), session(9, '이펙티브 타입스크립트 아이템 15')],
			8: [session(8, '수레바퀴 아래에서 130')],
			7: [session(7, '수레바퀴 아래에서 p239 완독'), session(7, '알고리즘 p10', 'study')],
			3: [session(3, '심판 p24'), { ...session(3, '남의 책 p99'), userId: 'U_OTHER' }],
		};
		for (const [daysAgo, list] of Object.entries(days)) {
			await env.STUDY_KV.put(`${TEAM}:sessions:${getDateKey(now - Number(daysAgo) * DAY)}`, JSON.stringify(list));
		}

		const token = await issueApiToken(env, TEAM, user);
		const { books } = await call('/api/books', token);
		expect(books.map((b: any) => [b.title, b.page, !!b.finishedAt])).toEqual([
			['심판', 24, false],
			['수레바퀴 아래에서', 239, true],
			['이펙티브 타입스크립트 아이템 15', undefined, false],
		]);
	});

	it('전체 쪽수 넣기 · 지우기 · 책 삭제', async () => {
		const token = await issueApiToken(env, TEAM, 'U_EDIT');
		let res = await call('/api/books', token, { title: '  데미안  ', totalPages: 240 });
		expect(res.books[0]).toMatchObject({ title: '데미안', totalPages: 240 });

		res = await call('/api/books', token, { title: '데미안', totalPages: null });
		expect(res.books[0].totalPages).toBeUndefined();

		expect((await callApi('/api/books', token, { title: '데미안', totalPages: -3 })).status).toBe(400);
		expect((await callApi('/api/books', token, { title: ' ' })).status).toBe(400);

		res = await call('/api/books', token, { title: '데미안', remove: true });
		expect(res.books).toEqual([]);
	});
});

describe('독서 세션', () => {
	it('책 제목으로 시작하고 끝낼 때 쪽수를 주면 "제목 p쪽" 으로 기록, 읽은 쪽수가 통계에 잡힌다', async () => {
		const user = 'U_READ';
		const token = await issueApiToken(env, TEAM, user);
		await call('/api/books', token, { title: '심판' });

		await call('/api/session/start', token, { channelId: null, label: '심판', tag: 'reading' });
		let end = await call('/api/session/end', token, { duration: 15 * 60_000, reading: { page: 40, totalPages: 320 } });
		expect(end.ok).toBe(true);

		await call('/api/session/start', token, { channelId: null, label: '심판', tag: 'reading' });
		end = await call('/api/session/end', token, { duration: 15 * 60_000, reading: { page: 75 } });

		const sessions = await mySessions(user);
		expect(sessions.map((s) => [s.label, s.book])).toEqual([
			['심판 p40', { title: '심판', page: 40 }],
			['심판 p75', { title: '심판', page: 75, fromPage: 40 }],
		]);

		const { books } = await call('/api/session', token);
		expect(books[0]).toMatchObject({ title: '심판', page: 75, totalPages: 320 });

		const stats = await call('/api/stats', token);
		expect(stats.reading).toEqual({ pages: 75, finished: [] });
	});

	it('완독하면 라벨에 완독, 이번 달 완독 목록에 들어간다', async () => {
		const user = 'U_DONE';
		const token = await issueApiToken(env, TEAM, user);
		await call('/api/session/start', token, { channelId: null, label: '데미안', tag: 'reading' });
		await call('/api/session/end', token, { duration: 15 * 60_000, reading: { page: 240, finished: true } });

		expect((await mySessions(user))[0]).toMatchObject({ label: '데미안 p240 완독', book: { title: '데미안', page: 240, finished: true } });
		expect((await call('/api/stats', token)).reading).toEqual({ pages: 240, finished: ['데미안'] });
		expect((await call('/api/books', token)).books[0].finishedAt).toBeTypeOf('number');
	});

	it('쪽수 없이 끝내도 기록되고, 계획에 직접 "제목 p쪽" 을 쓴 세션도 책 목록에 반영된다', async () => {
		const user = 'U_TYPED';
		const token = await issueApiToken(env, TEAM, user);
		await call('/api/session/start', token, { channelId: null, label: '변신', tag: 'reading' });
		await call('/api/session/end', token, { duration: 10 * 60_000 });

		await call('/api/session/start', token, { channelId: null, label: '변신 p30', tag: 'reading' });
		await call('/api/session/end', token, { duration: 10 * 60_000 });

		expect((await mySessions(user)).map((s) => s.label)).toEqual(['변신', '변신 p30']);
		expect((await call('/api/books', token)).books[0]).toMatchObject({ title: '변신', page: 30 });
	});

	it('독서가 아닌 세션은 reading 을 줘도 라벨을 바꾸지 않는다', async () => {
		const user = 'U_STUDY';
		const token = await issueApiToken(env, TEAM, user);
		await call('/api/session/start', token, { channelId: null, label: '알고리즘', tag: 'study' });
		await call('/api/session/end', token, { duration: 10 * 60_000, reading: { page: 10 } });

		const [session] = await mySessions(user);
		expect(session.label).toBe('알고리즘');
		expect(session.book).toBeUndefined();
	});
});
