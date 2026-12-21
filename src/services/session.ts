/**
 * 세션 관련 비즈니스 로직
 */

import type { Session, SessionSource } from '../types';
import { formatDuration } from '../utils/format';
import { getUserNames } from '../utils/slack';
import { applyStartStatus } from './slackStatus';
import { getWeekRangeForDate, getTodayKey, getDateRange } from '../utils/date';
import { readDailySessions } from './daily';
import { MEDALS } from '../constants/messages';

/** 현재 세션 상태 (App Home, /mystats 등에서 공통으로 쓰는 표현) */
export interface SessionState {
	state: 'focusing' | 'paused' | 'idle';
	startTime?: number;
	label?: string;
	tag?: string;
	elapsedMs?: number;
	pausedAt?: number;
	totalPauseDuration?: number;
}

/** 사용자의 현재 진행 중인 세션 상태를 조회 (KV checkin 파싱) */
export async function getUserSessionState(env: Env, teamId: string, userId: string): Promise<SessionState> {
	const checkIn = await env.STUDY_KV.get(`${teamId}:checkin:${userId}`);
	if (!checkIn) {
		return { state: 'idle' };
	}

	const now = Date.now();
	let startTime: number;
	let label: string | undefined;
	let tag: string | undefined;
	let pausedAt: number | undefined;
	let totalPauseDuration = 0;

	try {
		const parsed = JSON.parse(checkIn);
		if (typeof parsed === 'object' && parsed.time) {
			startTime = parsed.time;
			label = parsed.label;
			tag = parsed.tag;
			pausedAt = parsed.pausedAt;
			totalPauseDuration = parsed.totalPauseDuration || 0;
		} else {
			startTime = parseInt(checkIn);
		}
	} catch {
		startTime = parseInt(checkIn);
	}

	const ongoingPause = pausedAt ? now - pausedAt : 0;
	const elapsedMs = now - startTime - totalPauseDuration - ongoingPause;

	return {
		state: pausedAt ? 'paused' : 'focusing',
		startTime,
		label,
		tag,
		elapsedMs,
		pausedAt,
		totalPauseDuration,
	};
}

/**
 * 세션 시작 공통 처리 — checkin 저장, Slack status 변경, 오늘 참여자 등록.
 * 채널 메시지는 호출하는 쪽(/start, 계획 모달, 익스텐션 API)마다 달라서 여기서 보내지 않는다.
 * channelId가 있으면 lastChannel로 기억해 채널 컨텍스트가 없는 클라이언트(익스텐션)가 재사용한다.
 */
export async function beginSession(
	env: Env,
	teamId: string,
	userId: string,
	now: number,
	{ channelId, label, tag, source = 'slack' }: { channelId?: string; label?: string; tag?: string; source?: SessionSource }
): Promise<void> {
	const checkinData: Record<string, unknown> = { time: now, source };
	if (label) checkinData.label = label;
	if (tag) checkinData.tag = tag;
	if (channelId) checkinData.channelId = channelId;
	await env.STUDY_KV.put(`${teamId}:checkin:${userId}`, JSON.stringify(checkinData));

	if (channelId) {
		await env.STUDY_KV.put(`${teamId}:lastChannel:${userId}`, channelId);
	}

	await applyStartStatus(env, teamId, userId);

	const todayKey = getTodayKey();
	const todayList: string[] = JSON.parse((await env.STUDY_KV.get(`${teamId}:today:${todayKey}`)) || '[]');
	if (!todayList.includes(userId)) {
		todayList.push(userId);
		await env.STUDY_KV.put(`${teamId}:today:${todayKey}`, JSON.stringify(todayList));
	}
}

/** 사용자가 /start 한 채널 (익스텐션 채널 선택용) */
export interface RecentChannel {
	id: string;
	name: string;
	lastUsedAt: number;
}

const MAX_RECENT_CHANNELS = 10;

/** 슬래시 커맨드 payload의 channel_name을 사람이 읽을 이름으로 */
function displayChannelName(channelId: string, channelName: string): string {
	if (channelName === 'directmessage' || channelId.startsWith('D')) return '집중요정 DM';
	if (channelName === 'privategroup') return '비공개 채널';
	return `#${channelName}`;
}

/** /start 한 채널을 최근 채널 목록 맨 앞에 기록 (channels:read 권한 없이 채널 이름을 얻는 방법) */
export async function rememberChannel(env: Env, teamId: string, userId: string, channelId: string, channelName: string): Promise<void> {
	const channels = await getRecentChannels(env, teamId, userId);
	const next = [
		{ id: channelId, name: displayChannelName(channelId, channelName), lastUsedAt: Date.now() },
		...channels.filter((c) => c.id !== channelId),
	].slice(0, MAX_RECENT_CHANNELS);
	await env.STUDY_KV.put(`${teamId}:recentChannels:${userId}`, JSON.stringify(next));
}

export async function getRecentChannels(env: Env, teamId: string, userId: string): Promise<RecentChannel[]> {
	try {
		const parsed = JSON.parse((await env.STUDY_KV.get(`${teamId}:recentChannels:${userId}`)) || '[]');
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

/** 사용자의 오늘 집중 통계 — 누적 시간, 세션 개수 */
export interface TodayStats {
	totalMs: number;
	sessionCount: number;
}

export async function getUserTodayStats(env: Env, teamId: string, userId: string): Promise<TodayStats> {
	const todayKey = getTodayKey();
	const sessions: Session[] = JSON.parse((await env.STUDY_KV.get(`${teamId}:sessions:${todayKey}`)) || '[]');
	const mine = sessions.filter((s) => s.userId === userId);
	return {
		totalMs: mine.reduce((sum, s) => sum + s.duration, 0),
		sessionCount: mine.length,
	};
}

/** 기간 내 사용자의 집중 시간 합계 */
async function sumUserDuration(env: Env, teamId: string, userId: string, startDate: string, endDate: string): Promise<number> {
	const days = await readDailySessions(env, teamId, startDate, endDate);
	return days
		.flatMap(({ items }) => items)
		.filter((s) => s.userId === userId)
		.reduce((sum, s) => sum + s.duration, 0);
}

/** 사용자의 이번 달 누적 집중 시간 */
export async function getUserMonthTotal(env: Env, teamId: string, userId: string): Promise<number> {
	const { startDate, endDate } = getDateRange('thismonth');
	return sumUserDuration(env, teamId, userId, startDate, endDate);
}

/** 사용자의 이번 주 팀 내 랭킹 (1-indexed). 참여자 없으면 rank=0. */
export interface WeeklyRank {
	rank: number;
	totalMs: number;
	teamSize: number;
}

export async function getUserWeeklyRank(env: Env, teamId: string, userId: string): Promise<WeeklyRank> {
	const { startDate, endDate } = getWeekRangeForDate(Date.now());
	const totals: Record<string, number> = {};
	for (const { items } of await readDailySessions(env, teamId, startDate, endDate)) {
		for (const s of items) {
			totals[s.userId] = (totals[s.userId] || 0) + s.duration;
		}
	}

	const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
	const idx = sorted.findIndex(([uid]) => uid === userId);

	return {
		rank: idx >= 0 ? idx + 1 : 0,
		totalMs: idx >= 0 ? sorted[idx][1] : 0,
		teamSize: sorted.length,
	};
}

/** 이번 주 누적 시간 계산 */
export async function getWeekTotal(env: Env, teamId: string, userId: string): Promise<number> {
	return getWeekTotalForDate(env, teamId, userId, Date.now());
}

/** 특정 타임스탬프가 속한 주의 누적 시간 계산 */
export async function getWeekTotalForDate(env: Env, teamId: string, userId: string, ts: number): Promise<number> {
	const { startDate, endDate } = getWeekRangeForDate(ts);
	return sumUserDuration(env, teamId, userId, startDate, endDate);
}

/** 기간별 리포트 텍스트 생성 */
export async function generateReportText(
	env: Env,
	teamId: string,
	startDate: string,
	endDate: string,
	label: string
): Promise<string | null> {
	const stats: Record<string, number> = {};

	for (const { items } of await readDailySessions(env, teamId, startDate, endDate)) {
		for (const session of items) {
			stats[session.userId] = (stats[session.userId] || 0) + session.duration;
		}
	}

	const entries = Object.entries(stats).sort((a, b) => b[1] - a[1]);

	if (entries.length === 0) {
		return null;
	}

	// 사용자 이름들 한번에 조회
	const userIds = entries.map(([uid]) => uid);
	const userNames = await getUserNames(env, teamId, userIds);

	const lines = entries.map(([uid, ms], i) => {
		const medal = MEDALS[i] || `${i + 1}.`;
		const name = userNames.get(uid) || uid;
		return `${medal} ${name} - ${formatDuration(ms)}`;
	});

	const total = entries.reduce((sum, [, ms]) => sum + ms, 0);

	return (
		`:fairy-chart: *${label} 집중 시간 리포트*\n\n` +
		`${lines.join('\n')}\n\n` +
		`총 ${entries.length}명 | :fairy-hourglass: 합계 ${formatDuration(total)}`
	);
}
