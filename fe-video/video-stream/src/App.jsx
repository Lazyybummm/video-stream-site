// FILE: src/App.jsx
import { useEffect, useState } from 'react';
import './App.css';
import Landing from './components/Landing';
import Videoplayer from './components/videoPlayer';
import SearchResults from './components/searchResults';
import Login from './components/Login';
import Register from './components/Register';
import Profile from './components/Profile';

function App() {
  const [id, setid] = useState(null);
  const [results, setresults] = useState([]);
  const [selectedMedia, setSelectedMedia] = useState('movie'); 
  const [route, setRoute] = useState(() => window.history.state?.screen || 'landing');
  const [forYouCategory, setForYouCategory] = useState(() => window.history.state?.category || null);

  const navigate = (screen, { replace = false, category } = {}) => {
    const state = { ...(window.history.state || {}), previousScreen: route, screen, category: category || window.history.state?.category || null };
    if (replace) window.history.replaceState(state, '', window.location.href);
    else window.history.pushState(state, '', window.location.href);
    setRoute(screen);
    setForYouCategory(state.category);
  };

  useEffect(() => {
    if (!window.history.state?.screen) window.history.replaceState({ screen: 'landing' }, '', window.location.href);
    const onPopState = (event) => {
      setRoute(event.state?.screen || 'landing');
      setForYouCategory(event.state?.category || null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const setactive = navigate;

  return (
    <div className="App">
      
      {/* ROUTING LOGIC */}
      {route === 'landing' && (
        <Landing 
          setactive={setactive} 
          setid={setid} 
          setresults={setresults}
          selectedMedia={selectedMedia}
          setSelectedMedia={setSelectedMedia} 
        />
      )}

      {route === "player" && (
        <Videoplayer 
          tmdbid={id} 
          setid={setid} 
          setactive={setactive}
            onBack={() => window.history.state?.previousScreen ? window.history.back() : navigate('landing')}
          selectedMedia={selectedMedia} 
        />
      )}

      {route === "search" && (
        <SearchResults 
          setid={setid} 
          setactive={setactive} 
          results={results} 
          selectedMedia={selectedMedia}
        />
      )}

      {route === 'login' && (
        <Login setactive={setactive} />
      )}

      {route === 'register' && (
        <Register setactive={setactive} />
      )}

      {route === 'profile' && (
        <Profile setactive={setactive} setid={setid} setSelectedMedia={setSelectedMedia} />
      )}
      {route === 'for-you' && <Profile setactive={setactive} setid={setid} setSelectedMedia={setSelectedMedia} initialView="for-you" />}
      {route === 'for-you-genre' && <Profile setactive={setactive} setid={setid} setSelectedMedia={setSelectedMedia} initialView="genre" selectedGenre={forYouCategory} />}
    </div>
  );
}

export default App;
