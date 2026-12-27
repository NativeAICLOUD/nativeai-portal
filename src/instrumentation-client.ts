import { initBotId } from 'botid/client/core';
import { BOTID_ROUTES } from '@/lib/spam/shared';

// Invisible bot check (Vercel BotID, Basic) for every public endpoint that verifies it on the server.
initBotId({ protect: BOTID_ROUTES });
