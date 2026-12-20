// Appels HTTP vers le serveur, avec des messages d'erreur lisibles
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';
export const WS_URL = process.env.EXPO_PUBLIC_WS_URL ?? '';

// Delai maximum d'attente d'une reponse
const DELAI_MAX_MS = 8000;

// Messages affiches a l'utilisateur selon le code envoye par le serveur
const MESSAGES: Record<string, string> = {
  PARKING_COMPLET: 'Parking complet : la barrière ne peut pas être ouverte.',
  RATE_LIMITED: 'Trop de tentatives. Patientez quelques secondes.',
  ADMIN_REQUIS: "Action réservée à l'administrateur.",
  TOKEN_INVALIDE: 'Votre session a expiré. Reconnectez-vous.',
  IDENTIFIANTS_INVALIDES: "Nom d'utilisateur ou mot de passe incorrect.",
  BROKER_DECONNECTE: 'Le broker est déconnecté : commande non envoyée.',
  SERVEUR_INJOIGNABLE: 'Serveur injoignable. Vérifiez le réseau.',
};

export class ErreurApi extends Error {
  code: string;

  constructor(code: string, message?: string) {
    super(MESSAGES[code] ?? message ?? 'Une erreur est survenue.');
    this.code = code;
  }
}

type Options = {
  token?: string;
  corps?: object; // si present : requete POST
};

// Retourne la reponse JSON ou lance une ErreurApi
export async function appelerApi(chemin: string, { token, corps }: Options = {}) {
  const controleur = new AbortController();
  const minuterie = setTimeout(() => controleur.abort(), DELAI_MAX_MS);

  let resultat;

  try {
    const response = await fetch(`${API_URL}${chemin}`, {
      method: corps ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: corps ? JSON.stringify(corps) : undefined,
      signal: controleur.signal,
    });
    resultat = await response.json();
  } catch {
    throw new ErreurApi('SERVEUR_INJOIGNABLE');
  } finally {
    clearTimeout(minuterie);
  }

  if (!resultat.success) {
    throw new ErreurApi(resultat.code ?? 'INCONNUE', resultat.message);
  }

  return resultat;
}
