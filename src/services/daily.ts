/**
 * 날짜별로 나뉜 KV 기록을 기간 단위로 읽기
 *
 * 하루씩 순서대로 읽으면 한 달치만으로도 Slack의 3초 제한을 넘길 수 있어 항상 병렬로 읽는다.
 * 여러 날짜를 읽을 때는 루프를 새로 짜지 말고 이 함수들을 쓴다.
 */

import type { Session } from '../types';

export interface DailyRecords<T> {
	date: string;
	items: T[];
}

/** 시작일~종료일(포함)의 날짜 키 목록 (YYYY-MM-DD) */
export function listDateKeys(startDate: string, endDate: string): string[] {
	const keys: string[] = [];
	const current = new Date(startDate + 'T00:00:00Z');
	const end = new Date(endDate + 'T00:00:00Z');
	while (current <= end) {
		keys.push(current.toISOString().split('T')[0]);
		current.setUTCDate(current.getUTCDate() + 1);
	}
	return keys;
}

/** `${prefix}:${날짜}` 키들을 병렬로 읽어 날짜순으로 반환. 기록이 없는 날은 빈 배열 */
export async function readDaily<T>(env: Env, prefix: string, startDate: string, endDate: string): Promise<DailyRecords<T>[]> {
	return Promise.all(
		listDateKeys(startDate, endDate).map(async (date) => ({
			date,
			items: JSON.parse((await env.STUDY_KV.get(`${prefix}:${date}`)) || '[]') as T[],
		}))
	);
}

/** 기간 내 팀 전체 세션 (날짜별) */
export function readDailySessions(env: Env, teamId: string, startDate: string, endDate: string): Promise<DailyRecords<Session>[]> {
	return readDaily<Session>(env, `${teamId}:sessions`, startDate, endDate);
}
