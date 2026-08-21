import { movieNightLiveRepository } from "@/lib/movie-night/live/repository";
import type {
  MovieNightLiveSession,
  MovieNightVoteValue,
} from "@/lib/movie-night/live/types";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export const movieNightLiveService = {
  async start(
    crewId: string,
    expectedParticipantIds?: string[],
  ): Promise<MovieNightLiveSession> {
    if (!isSupabaseConfigured()) {
      throw new Error("Cloud is required for live Movie Night.");
    }
    return movieNightLiveRepository.start(crewId, expectedParticipantIds);
  },

  async getActive(crewId: string): Promise<MovieNightLiveSession | null> {
    if (!isSupabaseConfigured()) return null;
    return movieNightLiveRepository.getActive(crewId);
  },

  async refresh(sessionId: string): Promise<MovieNightLiveSession | null> {
    if (!isSupabaseConfigured()) return null;
    return movieNightLiveRepository.getById(sessionId);
  },

  async join(sessionId: string): Promise<MovieNightLiveSession> {
    if (!isSupabaseConfigured()) {
      throw new Error("Cloud is required for live Movie Night.");
    }
    return movieNightLiveRepository.join(sessionId);
  },

  async submitListChoice(input: { sessionId: string; listId: string }) {
    return movieNightLiveRepository.submitListChoice(input);
  },

  async myListChoice(sessionId: string) {
    return movieNightLiveRepository.myListChoice(sessionId);
  },

  async amParticipant(sessionId: string) {
    if (!isSupabaseConfigured()) return false;
    return movieNightLiveRepository.amParticipant(sessionId);
  },

  async listParticipantIds(sessionId: string) {
    if (!isSupabaseConfigured()) return [];
    return movieNightLiveRepository.listParticipantIds(sessionId);
  },

  async vote(input: {
    sessionId: string;
    movieId: string;
    vote: MovieNightVoteValue;
  }): Promise<MovieNightLiveSession> {
    return movieNightLiveRepository.submitVote(input);
  },

  async undoVote(input: {
    sessionId: string;
    movieId: string;
  }): Promise<MovieNightLiveSession> {
    return movieNightLiveRepository.undoVote(input);
  },

  async myVote(sessionId: string, movieId: string) {
    return movieNightLiveRepository.myVote(sessionId, movieId);
  },

  async completeRoulette(sessionId: string) {
    return movieNightLiveRepository.completeRoulette(sessionId);
  },

  async heartbeat(sessionId: string) {
    if (!isSupabaseConfigured()) return;
    await movieNightLiveRepository.heartbeat(sessionId);
  },

  async end(sessionId: string) {
    if (!isSupabaseConfigured()) {
      throw new Error("Cloud is required for live Movie Night.");
    }
    return movieNightLiveRepository.end(sessionId);
  },

  subscribe(
    sessionId: string,
    onChange: (session: MovieNightLiveSession) => void,
  ) {
    return movieNightLiveRepository.subscribe(sessionId, onChange);
  },
};
