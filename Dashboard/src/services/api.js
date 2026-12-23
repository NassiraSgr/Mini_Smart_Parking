
const API_URL = import.meta.env.VITE_API_URL;

let token = null;

export function definirToken(nouveauToken) {
    token = nouveauToken;
}

async function requeteAPI(endpoint, options = {}) {
    const reponse = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...options.headers
        }
    });

    const resultat = await reponse.json();

    if (!reponse.ok) {
        throw new Error(
            resultat.message || "Une erreur est survenue"
        );
    }

    return resultat;
}

export async function connecter(username, password) {
    const resultat = await requeteAPI("/api/login", {
        method: "POST",
        body: JSON.stringify({ username, password })
    });

    if (!resultat.success || !resultat.data?.token) {
        throw new Error("Réponse de connexion invalide");
    }

    definirToken(resultat.data.token);

    return resultat.data;
}

export async function obtenirParking() {
    return requeteAPI("/api/parking");
}

export async function obtenirHistorique(filtres = {}) {
    const params = new URLSearchParams(filtres);

    return requeteAPI(`/api/historique?${params.toString()}`);
}

export async function obtenirAudit(filtres = {}) {
    const params = new URLSearchParams(filtres);

    return requeteAPI(`/api/audit?${params.toString()}`);
}


export async function envoyerQuestionChatbot(question) {
    return requeteAPI("/api/chatbot", {
        method: "POST",
        body: JSON.stringify({ question })
    });
}

