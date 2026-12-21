---
title: /export
description: Export focus data.
sidebar:
  order: 9
---

Export your own focus records as text, a graph, or CSV. Only you can see the result.

## Usage

```
/export [format] [period]
```

Both are optional. `/export` on its own shows this week as text.

### Format

| Format | Result |
| --- | --- |
| `text` (default) | Text list |
| `graph` | Bar chart by category |
| `csv` | CSV file (sent by DM) |

### Period

| Period | Range |
| --- | --- |
| `thisweek` (default) | This week |
| `lastweek` | Last week |
| `thismonth` | This month |
| `lastmonth` | Last month |
| `YY-MM-DD YY-MM-DD` | From the start date to the end date |

## Examples

```
/export graph
/export csv lastweek
/export graph 26-10-01 26-10-31
```

Separate the two dates with a space, not `~`.
