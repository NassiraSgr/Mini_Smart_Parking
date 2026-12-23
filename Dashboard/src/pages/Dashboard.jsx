
import { useState, useEffect } from "react";
import {
    ParkingSquare,
    CarFront,
    ChartNoAxesCombined,
    DoorClosed,
    RefreshCw
} from "lucide-react";
import Chatbot from "../components/Chatbot";
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    LineChart,
    Line
} from "recharts";

import Sidebar from "../components/Sidebar";
import {
    obtenirParking,
    obtenirHistorique,
    obtenirAudit
} from "../services/api";

import "./Dashboard.css";

function CarteStatistique({ titre, valeur, description, Icon, couleur }) {
    return (
        <div className="stat-card">
            <div className={`stat-icon ${couleur}`}>
                <Icon size={24} />
            </div>

            <div>
                <p className="stat-title">{titre}</p>
                <h2 className="stat-value">{valeur}</h2>
                <p className="stat-description">{description}</p>
            </div>
        </div>
    );
}

function formaterDate(date) {
    return new Date(date).toLocaleString("fr-FR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });
}

export default function Dashboard({ utilisateur, onDeconnexion }) {
    const [pageActive, setPageActive] = useState("overview");
    const [parking, setParking] = useState(null);
    const [historique, setHistorique] = useState([]);
    const [erreur, setErreur] = useState("");
    const [chargementHistorique, setChargementHistorique] = useState(true);
    const [audit, setAudit] = useState([]);
    const [sourcesAudit, setSourcesAudit] = useState([]);
    const [categorieAudit, setCategorieAudit] = useState("");
    const [sourceAudit, setSourceAudit] = useState("");
    const [chargementAudit, setChargementAudit] = useState(false);
    const [erreurAudit, setErreurAudit] = useState("");
    const titres = {
        overview: "Vue générale",
        history: "Historique",
        audit: "Journal d'audit"
    };

    async function chargerParking() {
        try {
            const resultat = await obtenirParking();

            if (resultat.success) {
                setParking(resultat.data);
            }
        } catch (error) {
            setErreur(error.message);
        }
    }

    async function chargerHistorique() {
        try {
            setChargementHistorique(true);

            const resultat = await obtenirHistorique();

            if (resultat.success) {
                setHistorique(resultat.data);
            }

            setErreur("");
        } catch (error) {
            setErreur(error.message);
        } finally {
            setChargementHistorique(false);
        }
    }

    async function chargerAudit() {
        try {
            setChargementAudit(true);
            setErreurAudit("");

            const filtres = {};

            if (categorieAudit) {
                filtres.categorie = categorieAudit;
            }

            if (sourceAudit) {
                filtres.source = sourceAudit;
            }

            const resultat = await obtenirAudit(filtres);

            if (resultat.success) {
                setAudit(resultat.data);
                setSourcesAudit(resultat.sources || []);
            }
        } catch (error) {
            setErreurAudit(error.message);
        } finally {
            setChargementAudit(false);
        }
    }

    useEffect(() => {
        chargerParking();
        chargerHistorique();

        const intervalle = setInterval(() => {
            chargerParking();
            chargerHistorique();
        }, 10000);

        return () => clearInterval(intervalle);
    }, []);

    useEffect(() => {
        if (pageActive === "audit") {
            chargerAudit();
        }
    }, [pageActive, categorieAudit, sourceAudit]);

    const places = parking
        ? Object.entries(parking).filter(([nom]) =>
            nom.startsWith("P")
        )
        : [];

    const totalPlaces = places.length;

    const placesLibres = places.filter(
        ([, etat]) => etat.toLowerCase() === "libre"
    ).length;

    const placesOccupees = places.filter(
        ([, etat]) =>
            etat.toLowerCase() === "occupee" ||
            etat.toLowerCase() === "occupée"
    ).length;

    const tauxOccupation = totalPlaces > 0
        ? Math.round((placesOccupees / totalPlaces) * 100)
        : 0;

    const etatBarriere = parking?.barriere || "--";

    // Nombre d'événements par équipement
    const evenementsParEquipement = [
        { nom: "P01", total: 0 },
        { nom: "P02", total: 0 },
        { nom: "Barrière", total: 0 }
    ].map((element) => ({
        ...element,
        total: historique.filter((event) =>
            event.entity.toLowerCase() === element.nom.toLowerCase()
        ).length
    }));

    // Nombre d'événements par heure
    const evenementsParHeure = Object.values(
        historique.reduce((acc, event) => {
            const date = new Date(event.timestamp);
            const heure = date.toLocaleTimeString("fr-FR", {
                hour: "2-digit",
                minute: "2-digit"
            });

            if (!acc[heure]) {
                acc[heure] = { heure, total: 0 };
            }

            acc[heure].total += 1;

            return acc;
        }, {})
    ).sort((a, b) => a.heure.localeCompare(b.heure));

    return (
        <div className="dashboard-layout">
            <Sidebar
                pageActive={pageActive}
                changerPage={setPageActive}
            />

            <main className="dashboard-main">
                <header className="dashboard-header">
                    <div>
                        <h1>{titres[pageActive]}</h1>
                        <p>Bienvenue dans votre espace d'administration.</p>
                    </div>

                    <div className="dashboard-user">
                        <div className="user-avatar">
                            {utilisateur.username.charAt(0).toUpperCase()}
                        </div>

                        <div className="user-info">
                            <strong>{utilisateur.username}</strong>
                            <span>Administrateur</span>
                        </div>

                        <button
                            className="logout-button"
                            onClick={onDeconnexion}
                        >
                            Déconnexion
                        </button>
                    </div>
                </header>

                <section className="dashboard-content">

                    {pageActive === "overview" && (
                        <>
                            <h2>État du parking</h2>

                            <p className="section-description">
                                Suivi des places et de la barrière en temps réel.
                            </p>

                            {erreur && (
                                <p className="dashboard-error">{erreur}</p>
                            )}

                            {!parking && !erreur && (
                                <p>Chargement des données du parking...</p>
                            )}

                            {parking && (
                                <div className="stats-grid">
                                    <CarteStatistique
                                        titre="Places libres"
                                        valeur={placesLibres}
                                        description={`Sur ${totalPlaces} places`}
                                        Icon={ParkingSquare}
                                        couleur="green"
                                    />

                                    <CarteStatistique
                                        titre="Places occupées"
                                        valeur={placesOccupees}
                                        description={`Sur ${totalPlaces} places`}
                                        Icon={CarFront}
                                        couleur="orange"
                                    />

                                    <CarteStatistique
                                        titre="Taux d'occupation"
                                        valeur={`${tauxOccupation}%`}
                                        description="Occupation du parking"
                                        Icon={ChartNoAxesCombined}
                                        couleur="blue"
                                    />

                                    <CarteStatistique
                                        titre="Barrière"
                                        valeur={etatBarriere}
                                        description="État actuel"
                                        Icon={DoorClosed}
                                        couleur="purple"
                                    />
                                </div>
                            )}

                            <div className="charts-grid">
                                <div className="chart-card">
                                    <h3>Activité des équipements</h3>
                                    <p>Nombre de changements enregistrés par équipement</p>

                                    <ResponsiveContainer width="100%" height={280}>
                                        <BarChart data={evenementsParEquipement}>
                                            <CartesianGrid
                                                strokeDasharray="3 3"
                                                stroke="#26354b"
                                            />
                                            <XAxis dataKey="nom" stroke="#94a3b8" />
                                            <YAxis allowDecimals={false} stroke="#94a3b8" />
                                            <Tooltip />
                                            <Bar
                                                dataKey="total"
                                                name="Événements"
                                                fill="#3b82f6"
                                                radius={[6, 6, 0, 0]}
                                            />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>

                                <div className="chart-card">
                                    <h3>Activité au fil du temps</h3>
                                    <p>Nombre d'événements par heure</p>

                                    <ResponsiveContainer width="100%" height={280}>
                                        <LineChart data={evenementsParHeure}>
                                            <CartesianGrid
                                                strokeDasharray="3 3"
                                                stroke="#26354b"
                                            />
                                            <XAxis dataKey="heure" stroke="#94a3b8" />
                                            <YAxis allowDecimals={false} stroke="#94a3b8" />
                                            <Tooltip />
                                            <Line
                                                type="monotone"
                                                dataKey="total"
                                                name="Événements"
                                                stroke="#34d399"
                                                strokeWidth={3}
                                                dot={{ r: 4 }}
                                            />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            <div className="recent-events">
                                <div className="events-heading">
                                    <h3>Derniers événements</h3>
                                    <button onClick={chargerHistorique}>
                                        <RefreshCw size={15} />
                                        Actualiser
                                    </button>
                                </div>

                                {chargementHistorique ? (
                                    <p>Chargement de l'historique...</p>
                                ) : historique.length === 0 ? (
                                    <p>Aucun événement enregistré.</p>
                                ) : (
                                    <div className="table-wrapper">
                                        <table className="events-table">
                                            <thead>
                                                <tr>
                                                    <th>Équipement</th>
                                                    <th>Ancien état</th>
                                                    <th>Nouvel état</th>
                                                    <th>Date</th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {historique.slice(0, 5).map((event) => (
                                                    <tr key={event._id}>
                                                        <td>{event.entity}</td>
                                                        <td>{event.ancienneValeur}</td>
                                                        <td>{event.nouvelleValeur}</td>
                                                        <td>{formaterDate(event.timestamp)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </>
                    )}

                    {pageActive === "history" && (
                        <div className="recent-events">
                            <h2>Historique complet</h2>

                            {chargementHistorique ? (
                                <p>Chargement...</p>
                            ) : (
                                <div className="table-wrapper">
                                    <table className="events-table">
                                        <thead>
                                            <tr>
                                                <th>Équipement</th>
                                                <th>Ancien état</th>
                                                <th>Nouvel état</th>
                                                <th>Type</th>
                                                <th>Date</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {historique.map((event) => (
                                                <tr key={event._id}>
                                                    <td>{event.entity}</td>
                                                    <td>{event.ancienneValeur}</td>
                                                    <td>{event.nouvelleValeur}</td>
                                                    <td>{event.type}</td>
                                                    <td>{formaterDate(event.timestamp)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}

                    {pageActive === "audit" && (
                        <div className="recent-events">
                            <div className="events-heading">
                                <div>
                                    <h2>Journal d'audit</h2>
                                    <p>Suivi des connexions, anomalies et tentatives non autorisées.</p>
                                </div>

                                <button onClick={chargerAudit}>
                                    <RefreshCw size={15} />
                                    Actualiser
                                </button>
                            </div>

                            <div className="audit-filters">
                                <div>
                                    <label htmlFor="categorie-audit">Catégorie</label>
                                    <select
                                        id="categorie-audit"
                                        value={categorieAudit}
                                        onChange={(e) => setCategorieAudit(e.target.value)}
                                    >
                                        <option value="">Toutes les catégories</option>
                                        <option value="CONNEXION">CONNEXION</option>
                                        <option value="COUPURE">COUPURE</option>
                                        <option value="TENTATIVE">TENTATIVE</option>
                                    </select>
                                </div>

                                <div>
                                    <label htmlFor="source-audit">Source</label>
                                    <select
                                        id="source-audit"
                                        value={sourceAudit}
                                        onChange={(e) => setSourceAudit(e.target.value)}
                                    >
                                        <option value="">Toutes les sources</option>
                                        {sourcesAudit.map((source) => (
                                            <option key={source} value={source}>
                                                {source}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {erreurAudit && (
                                <p className="dashboard-error">{erreurAudit}</p>
                            )}

                            {chargementAudit ? (
                                <p>Chargement du journal d'audit...</p>
                            ) : audit.length === 0 ? (
                                <p>Aucun événement trouvé.</p>
                            ) : (
                                <>
                                    <p className="audit-count">
                                        {audit.length} événement(s) trouvé(s)
                                    </p>

                                    <div className="table-wrapper">
                                        <table className="events-table audit-table">
                                            <thead>
                                                <tr>
                                                    <th>Source</th>
                                                    <th>Type d'objet</th>
                                                    <th>Catégorie</th>
                                                    <th>Statut</th>
                                                    <th>Détails</th>
                                                    <th>Date</th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {audit.map((event) => (
                                                    <tr key={event._id}>
                                                        <td>{event.source}</td>
                                                        <td>{event.type_objet}</td>
                                                        <td>{event.categorie}</td>
                                                        <td>
                                                            <span className={`audit-status ${event.statut.toLowerCase()}`}>
                                                                {event.statut}
                                                            </span>
                                                        </td>
                                                        <td className="audit-details">
                                                            {event.details}
                                                        </td>
                                                        <td>
                                                            {formaterDate(event.horodatage || event.timestamp)}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                </section>
            </main>
            <Chatbot/>
        </div>
    );
}
