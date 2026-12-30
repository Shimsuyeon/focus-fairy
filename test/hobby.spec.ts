import { env, SELF } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';
import { issueApiToken } from '../src/api/auth';
import { parseHobbyKind, categoryLabel } from '../src/services/hobby';

const TEAM = 'T_HOBBY';

async function call(path: string, token: string, body?: unknown) {
	const res = await SELF.fetch(`https://example.com${path}`, {
		method: body === undefined ? 'GET' : 'POST',
		headers: {
			Authorization: `Bearer ${token}`,
			...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
		},
		body: body === undefined ? undefined : JSON.stringify(body),
	});
	return (await res.json()) as Record<string, any>;
}

describe('취미 종류', () => {
	it('라벨 첫 줄 앞머리에서 종류를 읽는다', () => {
		expect(parseHobbyKind('그림')).toBe('그림');
		expect(parseHobbyKind('그림 · 풍경 스케치')).toBe('그림');
		expect(parseHobbyKind('악기·쇼팽 녹턴\n하농')).toBe('악기');
		expect(parseHobbyKind('그림그리기')).toBe('그 외');
		expect(parseHobbyKind('피아노 연습')).toBe('그 외');
		expect(parseHobbyKind('')).toBe('그 외');
		expect(parseHobbyKind(undefined)).toBe('그 외');
	});

	it('Slack 메시지 카테고리는 취미일 때만 종류를 붙인다', () => {
		expect(categoryLabel('hobby', '그림 · 풍경')).toBe('취미 · 그림');
		expect(categoryLabel('hobby', '뜨개질')).toBe('취미');
		expect(categoryLabel('study', '그림 · 풍경')).toBe('공부');
		expect(categoryLabel(undefined, '그림')).toBeUndefined();
	});

	it('이번 달 통계에 종류별 취미 시간이 잡힌다', async () => {
		const user = 'U_HOBBY';
		const token = await issueApiToken(env, TEAM, user);
		const record = async (label: string, tag: string, minutes: number) => {
			await call('/api/session/start', token, { channelId: null, label, tag });
			await call('/api/session/end', token, { duration: minutes * 60_000 });
		};
		await record('그림 · 풍경 스케치', 'hobby', 60);
		await record('그림', 'hobby', 30);
		await record('악기 · 쇼팽', 'hobby', 20);
		await record('뜨개질', 'hobby', 10);
		await record('그림 공부', 'study', 40);

		const stats = await call('/api/stats', token);
		expect(stats.hobby).toEqual({ 그림: 90 * 60_000, 악기: 20 * 60_000, '그 외': 10 * 60_000 });
		expect(stats.byTag.hobby).toBe(120 * 60_000);
	});
});
