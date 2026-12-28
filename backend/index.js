import { createRemoteJWKSet, jwtVerify } from 'jose';
import { createApp } from './app.js';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'simonsaysgame-dac8f';

// Google's public keys for Firebase sign-ins, so no service account is needed
const keys = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

const verifyToken = async (token) => {
  const { payload } = await jwtVerify(token, keys, {
    algorithms: ['RS256'],
    audience: PROJECT_ID,
    issuer: `https://securetoken.google.com/${PROJECT_ID}`,
  });
  if (!payload.sub) throw new Error('Token has no user');
  return payload.sub;
};

if (!process.env.SPOONACULAR_API_KEY) {
  console.error('SPOONACULAR_API_KEY is not set (see docs/hosting.md)');
}

const port = process.env.PORT || 8787;
createApp({ apiKey: process.env.SPOONACULAR_API_KEY, verifyToken }).listen(port, () =>
  console.log(`cookmate-api listening on ${port}`)
);
