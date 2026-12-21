---
title: /export
description: 집중 데이터를 내보냅니다.
sidebar:
  order: 9
---

내 집중 기록을 텍스트, 그래프, CSV로 내보내요. 결과는 나에게만 보여요.

## 사용법

```
/export [형식] [기간]
```

둘 다 생략할 수 있어요. `/export`만 입력하면 이번 주 기록이 텍스트로 나와요.

### 형식

| 형식 | 결과 |
| --- | --- |
| `text` (기본) | 텍스트 목록 |
| `graph` | 카테고리별 막대 그래프 |
| `csv` | CSV 파일 (DM으로 전송) |

### 기간

| 기간 | 범위 |
| --- | --- |
| `thisweek` (기본) | 이번 주 |
| `lastweek` | 지난 주 |
| `thismonth` | 이번 달 |
| `lastmonth` | 지난 달 |
| `YY-MM-DD YY-MM-DD` | 시작일부터 종료일까지 |

## 예시

```
/export graph
/export csv lastweek
/export graph 26-10-01 26-10-31
```

날짜 사이에는 `~` 없이 띄어쓰기만 해요.
