import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/context/auth-context';

// Ecran de connexion (client ou admin)
export default function LoginScreen() {
  const { connecter, messageSession } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const valider = async () => {
    if (!username.trim() || !password) {
      setErreur("Entrez votre nom d'utilisateur et votre mot de passe.");
      return;
    }
    setErreur('');
    setEnvoi(true);
    try {
      await connecter(username.trim(), password);
    } catch (error) {
      setErreur((error as Error).message);
    }
    setEnvoi(false);
  };

  const message = erreur || messageSession;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Text style={styles.titre}>Smart Parking</Text>
        <Text style={styles.sousTitre}>Connectez-vous pour continuer</Text>

        <TextInput
          style={styles.champ}
          placeholder="Nom d'utilisateur"
          placeholderTextColor="#64748B"
          autoCapitalize="none"
          autoCorrect={false}
          value={username}
          onChangeText={setUsername}
        />
        <TextInput
          style={styles.champ}
          placeholder="Mot de passe"
          placeholderTextColor="#64748B"
          secureTextEntry
          autoCapitalize="none"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={valider}
        />

        {message ? <Text style={styles.erreur}>{message}</Text> : null}

        <Pressable
          style={[styles.bouton, envoi && styles.boutonInactif]}
          disabled={envoi}
          onPress={valider}>
          <Text style={styles.boutonTexte}>{envoi ? 'Connexion...' : 'Se connecter'}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FBFF' },
  container: { flex: 1, justifyContent: 'center', padding: 24, gap: 14 },
  titre: { fontSize: 28, fontWeight: 'bold', color: '#032B59' },
  sousTitre: { fontSize: 14, color: '#64748B', marginBottom: 10 },
  champ: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    fontSize: 16,
    color: '#032B59',
  },
  erreur: { color: '#B91C1C', fontSize: 14 },
  bouton: { backgroundColor: '#0066FF', borderRadius: 12, padding: 14, alignItems: 'center' },
  boutonInactif: { opacity: 0.6 },
  boutonTexte: { color: '#FFFFFF', fontWeight: 'bold' },
});
