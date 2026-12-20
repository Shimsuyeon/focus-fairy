/**
 * 독서 기록 — 사용자별 책 목록과 "제목 p쪽 [완독]" 라벨.
 * 라벨 형식을 그대로 쓰므로 Slack 메시지·기존 기록과 호환되고, Slack에서 직접 쓴 라벨도 책 목록에 반영된다.
 */

import type { Session, SessionBook } from '../types';
import { getDateKey } from '../utils/date';

export interface Book {
	title: string;
	/** 마지막으로 읽은 쪽 */
	page?: number;
	totalPages?: number;
	finishedAt?: number;
	updatedAt: number;
}

export const MAX_BOOKS = 30;
export const MAX_PAGE = 99999;
const MAX_TITLE = 100;
/** 책 목록이 없을 때 지난 독서 기록에서 만들어 올 기간 */
const BOOTSTRAP_DAYS = 120;

const booksKey = (teamId: string, userId: string) => `${teamId}:books:${userId}`;

export interface ParsedReading {
	title: string;
	page?: number;
	finished?: true;
}

/**
 * "수레바퀴 아래에서 p86", "심판 p317 완독", "데미안 120쪽" → 제목·쪽·완독.
 * "제목 130" 처럼 p 없는 숫자는 이미 아는 책일 때만 쪽으로 본다 ("아이템 15" 같은 제목 보호).
 */
export function parseReadingLabel(label: string | undefined, knownTitles: string[] = []): ParsedReading | null {
	const text = (label || '').split('\n')[0].trim();
	if (!text) return null;

	let rest = text;
	let finished: true | undefined;
	const done = /\s*완독$/.exec(rest);
	if (done) {
		finished = true;
		rest = rest.slice(0, done.index).trim();
	}

	const marked = /^(.+?)\s*(?:p\.?\s*(\d{1,5})|(\d{1,5})\s*(?:쪽|p))$/i.exec(rest);
	if (marked) return { title: marked[1].trim(), page: Number(marked[2] ?? marked[3]), finished };

	const bare = /^(.+?)\s+(\d{1,5})$/.exec(rest);
	if (bare && knownTitles.includes(bare[1].trim())) return { title: bare[1].trim(), page: Number(bare[2]), finished };

	return rest ? { title: rest.slice(0, MAX_TITLE), finished } : null;
}

export function formatReadingLabel(title: string, page?: number, finished?: boolean): string {
	return [title, page ? `p${page}` : '', finished ? '완독' : ''].filter(Boolean).join(' ');
}

export function normalizeTitle(value: unknown): string {
	return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE) : '';
}

/** 1 ~ MAX_PAGE 정수, 아니면 undefined */
export function normalizePage(value: unknown): number | undefined {
	const n = Number(value);
	return Number.isInteger(n) && n > 0 && n <= MAX_PAGE ? n : undefined;
}

function sortBooks(books: Book[]): Book[] {
	return books.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_BOOKS);
}

async function saveBooks(env: Env, teamId: string, userId: string, books: Book[]): Promise<Book[]> {
	const sorted = sortBooks(books);
	await env.STUDY_KV.put(booksKey(teamId, userId), JSON.stringify(sorted));
	return sorted;
}

/** 지난 독서 기록에서 책 목록 만들기 (책 목록이 처음 필요할 때 한 번) */
async function bootstrapBooks(env: Env, teamId: string, userId: string, now: number): Promise<Book[]> {
	const dates = Array.from({ length: BOOTSTRAP_DAYS }, (_, i) => getDateKey(now - i * 24 * 60 * 60 * 1000));
	const perDay = await Promise.all(dates.map((date) => env.STUDY_KV.get(`${teamId}:sessions:${date}`)));
	const reading = perDay
		.flatMap((raw) => {
			try {
				return raw ? (JSON.parse(raw) as Session[]) : [];
			} catch {
				return [];
			}
		})
		.filter((s) => s.userId === userId && s.tag === 'reading' && s.label)
		.sort((a, b) => a.start - b.start);

	// p 표시가 있는 기록으로 제목을 먼저 모은다
	const known = [...new Set(reading.map((s) => parseReadingLabel(s.label)).filter((p) => p?.page).map((p) => p!.title))];
	const books = new Map<string, Book>();
	for (const s of reading) {
		const parsed = parseReadingLabel(s.label, known);
		if (!parsed) continue;
		const book = books.get(parsed.title) || { title: parsed.title, updatedAt: s.end };
		if (parsed.page) book.page = parsed.page;
		if (parsed.finished) book.finishedAt = s.end;
		book.updatedAt = s.end;
		books.set(parsed.title, book);
	}
	return [...books.values()];
}

export async function getBooks(env: Env, teamId: string, userId: string, now = Date.now()): Promise<Book[]> {
	const raw = await env.STUDY_KV.get(booksKey(teamId, userId));
	if (raw) {
		try {
			const parsed = JSON.parse(raw);
			if (Array.isArray(parsed)) return parsed;
		} catch {
			// 깨진 값이면 다시 만든다
		}
	}
	return saveBooks(env, teamId, userId, await bootstrapBooks(env, teamId, userId, now));
}

/** 책 추가 / 전체 쪽수 수정. totalPages: null 이면 지운다 */
export async function upsertBook(
	env: Env,
	teamId: string,
	userId: string,
	title: string,
	{ totalPages }: { totalPages?: number | null } = {},
	now = Date.now()
): Promise<Book[]> {
	const books = await getBooks(env, teamId, userId, now);
	const book = books.find((b) => b.title === title) || { title, updatedAt: now };
	if (totalPages === null) delete book.totalPages;
	else if (totalPages !== undefined) book.totalPages = totalPages;
	book.updatedAt = now;
	return saveBooks(env, teamId, userId, [book, ...books.filter((b) => b !== book)]);
}

export async function removeBook(env: Env, teamId: string, userId: string, title: string): Promise<Book[]> {
	const books = await getBooks(env, teamId, userId);
	return saveBooks(env, teamId, userId, books.filter((b) => b.title !== title));
}

/**
 * 독서 세션이 끝날 때 — 라벨에서 책·쪽을 읽어 책 목록을 갱신하고 세션 기록에 남길 값을 돌려준다.
 * 라벨이 없으면 null.
 */
export async function recordReading(env: Env, teamId: string, userId: string, label: string | undefined, now = Date.now()): Promise<SessionBook | null> {
	const books = await getBooks(env, teamId, userId, now);
	const parsed = parseReadingLabel(label, books.map((b) => b.title));
	if (!parsed) return null;

	const book = books.find((b) => b.title === parsed.title) || { title: parsed.title, updatedAt: now };
	const result: SessionBook = { title: parsed.title };
	if (book.page) result.fromPage = book.page;
	if (parsed.page) {
		result.page = parsed.page;
		book.page = parsed.page;
	}
	if (parsed.finished) {
		result.finished = true;
		book.finishedAt = now;
	} else if (parsed.page && book.finishedAt) {
		delete book.finishedAt; // 다시 읽기 시작
	}
	book.updatedAt = now;
	await saveBooks(env, teamId, userId, [book, ...books.filter((b) => b !== book)]);
	return result;
}

/** 세션 한 번에 읽은 쪽수 (처음 기록한 책은 1쪽부터 읽었다고 본다) */
export function pagesRead(book: SessionBook | undefined): number {
	if (!book?.page) return 0;
	return Math.max(0, book.page - (book.fromPage ?? 0));
}
