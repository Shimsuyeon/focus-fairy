/**
 * 취미 종류 — 독서의 "제목 p쪽"처럼 라벨 앞머리에 종류를 적는다: "그림" / "그림 · 풍경 스케치".
 * 라벨만으로 정해지므로 Slack에서 직접 "악기 · 쇼팽" 처럼 적어도 같은 종류로 모인다.
 */

import { SESSION_TAGS } from '../constants/messages';

/** 종류 이름 (라벨 앞머리). 클라이언트 extension/api.js 의 HOBBY_KINDS 와 같은 순서·이름 */
export const HOBBY_KINDS = ['그림', '악기', '글쓰기', '만들기', '사진'] as const;
/** 위 종류로 시작하지 않는 취미 기록 */
export const HOBBY_OTHER = '그 외';

const SEPARATOR = /^\s*·\s*/;

/** 라벨 첫 줄 앞머리의 종류. 없으면 '그 외' */
export function parseHobbyKind(label: string | undefined): string {
	const first = (label || '').split('\n')[0].trim();
	for (const kind of HOBBY_KINDS) {
		if (first === kind) return kind;
		if (first.startsWith(kind) && SEPARATOR.test(first.slice(kind.length))) return kind;
	}
	return HOBBY_OTHER;
}

/** Slack 메시지에 쓰는 카테고리 이름 — 취미는 종류까지 ("취미 · 그림") */
export function categoryLabel(tag: string | undefined, label: string | undefined): string | undefined {
	if (!tag) return undefined;
	const name = SESSION_TAGS.find((t) => t.value === tag)?.label || '기타';
	if (tag !== 'hobby') return name;
	const kind = parseHobbyKind(label);
	return kind === HOBBY_OTHER ? name : `${name} · ${kind}`;
}
