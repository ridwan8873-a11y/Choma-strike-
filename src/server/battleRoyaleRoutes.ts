import { Router } from 'express';
import { brStore } from './battleRoyaleStore';

export const battleRoyaleRouter = Router();

battleRoyaleRouter.get('/season', (_req, res) => {
  res.json({ season: brStore.getSeason() });
});

battleRoyaleRouter.get('/profile', (req, res) => {
  const playerId = typeof req.query.playerId === 'string' ? req.query.playerId : 'player_local';
  const playerName = typeof req.query.playerName === 'string' ? req.query.playerName : undefined;
  const profile = brStore.getOrCreateProfile(playerId, playerName);
  res.json({ profile, season: brStore.getSeason() });
});

battleRoyaleRouter.get('/leaderboard', (req, res) => {
  const playerId = typeof req.query.playerId === 'string' ? req.query.playerId : undefined;
  const entries = brStore.getLeaderboard(playerId);
  res.json({ entries, season: brStore.getSeason() });
});

battleRoyaleRouter.post('/match/start', (req, res) => {
  const body = req.body || {};
  const session = brStore.startMatchSession({
    playerId: body.playerId || 'player_local',
    playerName: body.playerName,
    botDifficulty: body.botDifficulty,
    realPlayerCount: body.realPlayerCount,
    botCount: body.botCount,
  });
  res.json(session);
});

battleRoyaleRouter.post('/match/complete', (req, res) => {
  const body = req.body || {};
  const outcome = brStore.completeMatch({
    matchId: body.matchId,
    sessionToken: body.sessionToken,
    playerId: body.playerId || 'player_local',
    playerName: body.playerName,
    placement: Number(body.placement),
    eliminations: Number(body.eliminations),
    damageDealt: Number(body.damageDealt),
    survivalTime: Number(body.survivalTime),
    killerName: body.killerName ?? null,
  });

  if (!outcome.ok) {
    res.status(outcome.status).json({ error: outcome.error });
    return;
  }

  res.json({ result: outcome.result, profile: outcome.profile });
});

battleRoyaleRouter.post('/rewards/claim', (req, res) => {
  const body = req.body || {};
  const outcome = brStore.claimReward(body.playerId || 'player_local', body.rewardId || '');
  if (!outcome.ok) {
    res.status(400).json({ error: outcome.error });
    return;
  }
  res.json({ profile: outcome.profile, reward: outcome.reward });
});
