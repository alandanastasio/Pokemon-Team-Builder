import { useCallback, useEffect, useState } from 'react';
import type { BattleFormat } from '../types/champions';
import type { Team, TeamMember } from '../types/team';

const STORAGE_KEY = 'champions-teambuilder:teams:v1';
const MAX_TEAM_SIZE = 6;

function loadInitialTeams(): Team[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `team-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function useTeams() {
  const [teams, setTeams] = useState<Team[]>(loadInitialTeams);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(teams));
    } catch {
      // Ignore storage quota errors
    }
  }, [teams]);

  const createTeam = useCallback((name: string, format: BattleFormat): Team => {
    const now = new Date().toISOString();
    const newTeam: Team = {
      id: generateId(),
      name: name.trim(),
      format,
      members: [],
      createdAt: now,
      updatedAt: now,
    };
    setTeams((prev) => [newTeam, ...prev]);
    return newTeam;
  }, []);

  const deleteTeam = useCallback((id: string) => {
    setTeams((prev) => prev.filter((team) => team.id !== id));
  }, []);

  const renameTeam = useCallback((teamId: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    setTeams((prev) =>
      prev.map((team) =>
        team.id === teamId ? { ...team, name: trimmed, updatedAt: now } : team
      )
    );
  }, []);

  const addMember = useCallback((teamId: string, member: TeamMember) => {
    const now = new Date().toISOString();
    setTeams((prev) =>
      prev.map((team) => {
        if (team.id !== teamId) return team;
        if (team.members.length >= MAX_TEAM_SIZE) return team;
        if (team.members.some((m) => m.pokemonId === member.pokemonId)) return team;
        return {
          ...team,
          members: [...team.members, member],
          updatedAt: now,
        };
      })
    );
  }, []);

  const updateMember = useCallback(
    (teamId: string, slotIndex: number, updater: (member: TeamMember) => TeamMember) => {
      const now = new Date().toISOString();
      setTeams((prev) =>
        prev.map((team) => {
          if (team.id !== teamId) return team;
          if (slotIndex < 0 || slotIndex >= team.members.length) return team;
          const nextMembers = team.members.map((m, idx) =>
            idx === slotIndex ? updater(m) : m
          );
          return { ...team, members: nextMembers, updatedAt: now };
        })
      );
    },
    []
  );

  const removeMember = useCallback((teamId: string, slotIndex: number) => {
    const now = new Date().toISOString();
    setTeams((prev) =>
      prev.map((team) => {
        if (team.id !== teamId) return team;
        return {
          ...team,
          members: team.members.filter((_, idx) => idx !== slotIndex),
          updatedAt: now,
        };
      })
    );
  }, []);

  const replaceMembers = useCallback((teamId: string, members: TeamMember[]) => {
    const now = new Date().toISOString();
    setTeams((prev) =>
      prev.map((team) => {
        if (team.id !== teamId) return team;
        return {
          ...team,
          members: members.slice(0, MAX_TEAM_SIZE),
          updatedAt: now,
        };
      })
    );
  }, []);

  const importTeam = useCallback(
    (name: string, format: BattleFormat, members: TeamMember[]): Team => {
      const now = new Date().toISOString();
      const newTeam: Team = {
        id: generateId(),
        name: name.trim() || 'Equipo importado',
        format,
        members: members.slice(0, MAX_TEAM_SIZE),
        createdAt: now,
        updatedAt: now,
      };
      setTeams((prev) => [newTeam, ...prev]);
      return newTeam;
    },
    []
  );

  const importTeamsBundle = useCallback((incoming: Team[]): number => {
    if (incoming.length === 0) return 0;
    const now = new Date().toISOString();
    const cloned: Team[] = incoming.map((team) => ({
      id: generateId(),
      name: team.name.trim() || 'Equipo importado',
      format: team.format === 'singles' ? 'singles' : 'doubles',
      members: team.members.slice(0, MAX_TEAM_SIZE),
      createdAt: team.createdAt || now,
      updatedAt: now,
    }));
    setTeams((prev) => [...cloned, ...prev]);
    return cloned.length;
  }, []);

  return {
    teams,
    createTeam,
    deleteTeam,
    renameTeam,
    addMember,
    updateMember,
    removeMember,
    replaceMembers,
    importTeam,
    importTeamsBundle,
  };
}
