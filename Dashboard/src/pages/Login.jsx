
import { useState } from "react";
import { LockKeyhole, Mail, Eye, EyeOff, ParkingSquare } from "lucide-react";
import { connecter } from "../services/api";
import "./Login.css";

export default function Login({ onConnexion }) {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [afficherPassword, setAfficherPassword] = useState(false);
    const [erreur, setErreur] = useState("");
    const [chargement, setChargement] = useState(false);

    async function gererConnexion(e) {
        e.preventDefault();
        setErreur("");
        setChargement(true);

        try {
            const utilisateur = await connecter(username, password);

            if (utilisateur.role !== "admin") {
                setErreur("Accès réservé à l'administrateur.");
                return;
            }

            onConnexion(utilisateur);
        } catch (error) {
            setErreur(error.message);
        } finally {
            setChargement(false);
        }
    }

    return (
        <main className="login-page">
            <section className="login-card">
                <div className="login-logo">
                    <ParkingSquare size={35} />
                </div>

                <h1>Smart Parking</h1>
                <p className="login-subtitle">
                    Administration du système intelligent
                </p>

                <form onSubmit={gererConnexion}>
                    <label>Nom d'utilisateur</label>

                    <div className="login-input">
                        <Mail size={19} />
                        <input
                            type="text"
                            placeholder="Votre nom d'utilisateur"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            required
                        />
                    </div>

                    <label>Mot de passe</label>

                    <div className="login-input">
                        <LockKeyhole size={19} />
                        <input
                            type={afficherPassword ? "text" : "password"}
                            placeholder="Votre mot de passe"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />

                        <button
                            type="button"
                            className="password-toggle"
                            onClick={() =>
                                setAfficherPassword(!afficherPassword)
                            }
                        >
                            {afficherPassword
                                ? <EyeOff size={19} />
                                : <Eye size={19} />}
                        </button>
                    </div>

                    {erreur && (
                        <p className="login-error">{erreur}</p>
                    )}

                    <button
                        type="submit"
                        className="login-button"
                        disabled={chargement}
                    >
                        {chargement ? "Connexion..." : "Se connecter"}
                    </button>
                </form>

                <p className="login-footer">
                    Accès sécurisé réservé aux administrateurs
                </p>
            </section>
        </main>
    );
}
