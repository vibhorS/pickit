# Live Movie Night Protocol

Server-authoritative synchronized Movie Night.

## State machine

```
WAITING_FOR_CREW
      ↓  (expected participants join — or all crew if roster unset)
LIST_SELECTION
      ↓  (all participants submit a list choice)
MOVIE_ROUND
      ↓  (unanimous Watch → WINNER)
      ↓  (unanimous Pass / mixed → next movie or maybe)
      ↓  (pool exhausted + maybe → ROULETTE)
      ↓  (pool exhausted + no maybe → COMPLETE)
ROULETTE
      ↓
WINNER
      ↓
COMPLETE
```

Clients **render** session state. They never advance movies or pick winners locally.

## Privacy

- Votes live in `movie_night_votes` — own rows only via RLS / `my_movie_night_vote`
- List choices live in `movie_night_list_choices` — own rows only via RLS / `my_movie_night_list_choice`
- Session Realtime updates only after collective resolution (no mid-round vote leak)
- Never show who voted, vote counts, or another user's list choice before resolution
- App presence (`presence`) is unrelated to Movie Night join / vibe / vote status

## RPCs

| RPC | Role |
| --- | --- |
| `start_movie_night(crew_id, expected_participant_ids?)` | Create `WAITING_FOR_CREW` (host present). Completes prior active nights first. Solo / solo-expected → `LIST_SELECTION`. |
| `join_movie_night(session_id)` | Explicit join. When expected roster is full → `LIST_SELECTION`. |
| `get_active_movie_night(crew_id)` | **Read-only** restore. |
| `submit_movie_night_list_choice` | Lock own list. When all chosen → resolve union/same → `MOVIE_ROUND`. |
| `submit_movie_night_vote` | Private vote. Resolve only when all voted. |
| `undo_movie_night_vote` | Delete own vote only while the current round is still open. |
| `list_movie_night_participant_ids` | Joined participant ids for waiting UI. |
| `complete_movie_night_roulette` | After shared spin window → `WINNER`. |
| `heartbeat_movie_night` | `last_seen_at` only. |
| `end_movie_night` | Mark `COMPLETE`. |
| `my_movie_night_vote` / `my_movie_night_list_choice` | Own private restore. |

## Reconnect

Restore any of: `WAITING_FOR_CREW`, `LIST_SELECTION`, `MOVIE_ROUND`, `ROULETTE`, `WINNER`.

Do not restore `COMPLETE`. Do not auto-join — invitees must call `join_movie_night`.

Lobby **Start** must not silently attach to an existing night — prompt Resume vs Start Fresh.

## Client orchestration

`MovieNightFlow` is a thin shell:

- lobby / resume prompt / who's watching (3+)
- waiting / join (participation ≠ presence)
- list selection
- `SyncedMovieNightPlay` for rounds / roulette / winner / no-match

Canonical lineup = `session.active_movie_ids`. Hydrate movies from that array.
