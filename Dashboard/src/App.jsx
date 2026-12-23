
import { useState } from "react";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";

function App() {
    const [utilisateur, setUtilisateur] = useState(null);

    function gererDeconnexion() {
        setUtilisateur(null);
    }

    if (!utilisateur) {
        return <Login onConnexion={setUtilisateur} />;
    }

    return (
        <Dashboard
            utilisateur={utilisateur}
            onDeconnexion={gererDeconnexion}
        />
    );
}

export default App;
