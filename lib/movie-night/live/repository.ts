import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  isMovieNightSessionActive,
  mapMovieNightSessionRow,
  type MovieNightLiveSession,
  type MovieNightVoteValue,
} from "@/lib/movie-night/live/types";

function asRow(data: unknown): Record<string, unknown> | null {
  if (!data) return null;
  if (Array.isArray(data)) {
    const first = data[0];
    return first && typeof first === "object"
      ? (first as Record<string, unknown>)
      : null;
  }
  if (typeof data === "object") return data as Record<string, unknown>;
  return null;
}

export const movieNightLiveRepository = {
  async start(
    crewId: string,
    expectedParticipantIds?: string[],
  ): Promise<MovieNightLiveSession> {
    const supabase = getSupabaseBrowserClient();
    const payload: {
      p_crew_id: string;
      p_expected_participant_ids?: string[];
    } = { p_crew_id: crewId };
    if (expectedParticipantIds && expectedParticipantIds.length > 0) {
      payload.p_expected_participant_ids = expectedParticipantIds;
    }
    const { data, error } = await supabase.rpc("start_movie_night", payload);
    if (error) throw new Error(error.message);
    const row = asRow(data);
    if (!row) throw new Error("Could not start Movie Night.");
    return mapMovieNightSessionRow(row);
  },

  async getActive(crewId: string): Promise<MovieNightLiveSession | null> {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.rpc("get_active_movie_night", {
      p_crew_id: crewId,
    });
    if (error) throw new Error(error.message);
    const row = asRow(data);
    if (!row) return null;
    const session = mapMovieNightSessionRow(row);
    return isMovieNightSessionActive(session) ? session : null;
  },

  async getById(sessionId: string): Promise<MovieNightLiveSession | null> {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("movie_night_sessions")
      .select("*")
      .eq("id", sessionId)
      .is("deleted_at", null)
      .limit(1);
    if (error) throw new Error(error.message);
    const row = data?.[0] as Record<string, unknown> | undefined;
    return row ? mapMovieNightSessionRow(row) : null;
  },

  async join(sessionId: string): Promise<MovieNightLiveSession> {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.rpc("join_movie_night", {
      p_session_id: sessionId,
    });
    if (error) throw new Error(error.message);
    const row = asRow(data);
    if (!row) throw new Error("Could not join Movie Night.");
    return mapMovieNightSessionRow(row);
  },

  async submitListChoice(input: {
    sessionId: string;
    listId: string;
  }): Promise<MovieNightLiveSession> {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.rpc(
      "submit_movie_night_list_choice",
      {
        p_session_id: input.sessionId,
        p_list_id: input.listId,
      },
    );
    if (error) throw new Error(error.message);
    const row = asRow(data);
    if (!row) throw new Error("Could not submit list choice.");
    return mapMovieNightSessionRow(row);
  },

  async myListChoice(sessionId: string): Promise<string | null> {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.rpc("my_movie_night_list_choice", {
      p_session_id: sessionId,
    });
    if (error) throw new Error(error.message);
    return typeof data === "string" && data.length > 0 ? data : null;
  },

  async amParticipant(sessionId: string): Promise<boolean> {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.rpc("is_movie_night_participant", {
      p_session_id: sessionId,
    });
    if (error) throw new Error(error.message);
    return Boolean(data);
  },

  async submitVote(input: {
    sessionId: string;
    movieId: string;
    vote: MovieNightVoteValue;
  }): Promise<MovieNightLiveSession> {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.rpc("submit_movie_night_vote", {
      p_session_id: input.sessionId,
      p_movie_id: input.movieId,
      p_vote: input.vote,
    });
    if (error) throw new Error(error.message);
    const row = asRow(data);
    if (!row) throw new Error("Vote failed.");
    return mapMovieNightSessionRow(row);
  },

  async myVote(
    sessionId: string,
    movieId: string,
  ): Promise<MovieNightVoteValue | null> {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.rpc("my_movie_night_vote", {
      p_session_id: sessionId,
      p_movie_id: movieId,
    });
    if (error) throw new Error(error.message);
    if (data === "watch" || data === "pass") return data;
    return null;
  },

  async undoVote(input: {
    sessionId: string;
    movieId: string;
  }): Promise<MovieNightLiveSession> {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.rpc("undo_movie_night_vote", {
      p_session_id: input.sessionId,
      p_movie_id: input.movieId,
    });
    if (error) throw new Error(error.message);
    const row = asRow(data);
    if (!row) throw new Error("Could not undo vote.");
    return mapMovieNightSessionRow(row);
  },

  async listParticipantIds(sessionId: string): Promise<string[]> {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.rpc(
      "list_movie_night_participant_ids",
      { p_session_id: sessionId },
    );
    if (error) throw new Error(error.message);
    if (!Array.isArray(data)) return [];
    return data.map((id) => String(id));
  },

  async completeRoulette(sessionId: string): Promise<MovieNightLiveSession> {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.rpc(
      "complete_movie_night_roulette",
      { p_session_id: sessionId },
    );
    if (error) throw new Error(error.message);
    const row = asRow(data);
    if (!row) throw new Error("Could not complete roulette.");
    return mapMovieNightSessionRow(row);
  },

  async heartbeat(sessionId: string): Promise<void> {
    const supabase = getSupabaseBrowserClient();
    await supabase.rpc("heartbeat_movie_night", {
      p_session_id: sessionId,
    });
  },

  async end(sessionId: string): Promise<MovieNightLiveSession> {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.rpc("end_movie_night", {
      p_session_id: sessionId,
    });
    if (error) throw new Error(error.message);
    const row = asRow(data);
    if (!row) throw new Error("Could not end Movie Night.");
    return mapMovieNightSessionRow(row);
  },

  subscribe(
    sessionId: string,
    onChange: (session: MovieNightLiveSession) => void,
  ): () => void {
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`movie-night:${sessionId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "movie_night_sessions",
          filter: `id=eq.${sessionId}`,
        },
        (payload) => {
          const row = (payload.new ?? null) as Record<string, unknown> | null;
          if (row && row.id) onChange(mapMovieNightSessionRow(row));
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  },
};
