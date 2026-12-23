
import { useState } from "react";
import { MessageCircle, X, Send, Bot, User } from "lucide-react";
import { envoyerQuestionChatbot } from "../services/api";
import "./Chatbot.css";

export default function Chatbot() {
    const [ouvert, setOuvert] = useState(false);
    const [question, setQuestion] = useState("");
    const [messages, setMessages] = useState([
        {
            role: "bot",
            texte: "Bonjour ! Je peux analyser l'historique IoT et les anomalies de votre parking."
        }
    ]);
    const [chargement, setChargement] = useState(false);

    async function envoyerMessage(e) {
        e.preventDefault();

        const texte = question.trim();

        if (!texte || chargement) return;

        setMessages(prev => [
            ...prev,
            { role: "user", texte }
        ]);

        setQuestion("");
        setChargement(true);

        try {
            const resultat = await envoyerQuestionChatbot(texte);

            setMessages(prev => [
                ...prev,
                {
                    role: "bot",
                    texte: resultat.reponse,
                    sources: resultat.sources || []
                }
            ]);
        } catch (error) {
            setMessages(prev => [
                ...prev,
                {
                    role: "bot",
                    texte: "Erreur : " + error.message
                }
            ]);
        } finally {
            setChargement(false);
        }
    }

    return (
        <div className="chatbot-container">
            {!ouvert ? (
                <button
                    className="chatbot-toggle"
                    onClick={() => setOuvert(true)}
                    aria-label="Ouvrir le chatbot"
                >
                    <MessageCircle size={25} />
                </button>
            ) : (
                <div className="chatbot-window">
                    <header className="chatbot-header">
                        <div>
                            <Bot size={22} />
                            <div>
                                <strong>Assistant Smart Parking</strong>
                                <span>Analyse des données MongoDB</span>
                            </div>
                        </div>

                        <button onClick={() => setOuvert(false)}>
                            <X size={20} />
                        </button>
                    </header>

                    <div className="chatbot-messages">
                        {messages.map((message, index) => (
                            <div
                                key={index}
                                className={`chat-message ${message.role}`}
                            >
                                <div className="chat-avatar">
                                    {message.role === "bot"
                                        ? <Bot size={17} />
                                        : <User size={17} />
                                    }
                                </div>

                                <div className="chat-bubble">
                                    <p>{message.texte}</p>

                                    {message.sources?.length > 0 && (
                                        <div className="chat-sources">
                                            <strong>
                                                Événements sources :
                                            </strong>

                                            {message.sources.map((source, i) => (
                                                <div key={i}>
                                                    <span>
                                                        {source.source || "Source inconnue"}
                                                    </span>

                                                    <span>
                                                        {source.entity || source.categorie}
                                                    </span>

                                                    <span>
                                                        {source.statut}
                                                    </span>

                                                    <small>
                                                        {source.timestamp
                                                            ? new Date(source.timestamp).toLocaleString("fr-FR")
                                                            : "Date inconnue"}
                                                    </small>

                                                    <small>
                                                        {source.details ||
                                                            `${source.ancienneValeur} → ${source.nouvelleValeur}`}
                                                    </small>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}

                        {chargement && (
                            <p className="chat-loading">
                                Analyse des données en cours...
                            </p>
                        )}
                    </div>

                    <form
                        className="chatbot-input"
                        onSubmit={envoyerMessage}
                    >
                        <input
                            value={question}
                            onChange={e => setQuestion(e.target.value)}
                            placeholder="Posez votre question..."
                            maxLength={500}
                        />

                        <button
                            type="submit"
                            disabled={!question.trim() || chargement}
                        >
                            <Send size={18} />
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
}
