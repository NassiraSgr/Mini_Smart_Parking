
import {
    LayoutDashboard,
    History,
    ShieldCheck,
    CarFront
} from "lucide-react";

import "./Sidebar.css";

export default function Sidebar({ pageActive, changerPage }) {
    const menus = [
        {
            id: "overview",
            label: "Vue générale",
            icon: LayoutDashboard
        },
        {
            id: "history",
            label: "Historique",
            icon: History
        },
        {
            id: "audit",
            label: "Journal d'audit",
            icon: ShieldCheck
        }
    ];

    return (
        <aside className="sidebar">
            <div className="sidebar-brand">
                <div className="sidebar-logo">
                    <CarFront size={25} />
                </div>

                <div>
                    <h2>Smart Parking</h2>
                    <span>Administration</span>
                </div>
            </div>

            <p className="sidebar-section-title">
                MENU PRINCIPAL
            </p>

            <nav className="sidebar-nav">
                {menus.map((menu) => {
                    const Icon = menu.icon;

                    return (
                        <button
                            key={menu.id}
                            className={`sidebar-link ${
                                pageActive === menu.id ? "active" : ""
                            }`}
                            onClick={() => changerPage(menu.id)}
                        >
                            <Icon size={20} />
                            <span>{menu.label}</span>
                        </button>
                    );
                })}
            </nav>

            <div className="sidebar-footer">
                <span className="status-indicator"></span>
                Système Smart Parking
            </div>
        </aside>
    );
}
