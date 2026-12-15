import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import SportsWorlds from './pages/SportsWorlds';
import AdminDashboard from './pages/AdminDashboard';
import AdultShortsPage from './pages/AdultShortsPage';
import ShortsCreatorPage from './pages/ShortsCreatorPage';
import ChallengesPage from './pages/ChallengesPage';
import ToysPage from './pages/ToysPage';
import LibraryPage from './pages/LibraryPage';
import { PleziahPage } from './pages/PleziahHub';
import PleziahHomePage from './pages/PleziahHomePage';
import PleziahChatPage from './pages/PleziahChatPage';
import PleziahSectionsNav from './components/PleziahSectionsNav';
import PleziahAccessGate from './components/PleziahAccessGate';
import './pleziah-v5.css';

function AppRoutes(){
  const {pathname}=useLocation();
  const showSections=(pathname==='/adult'||pathname==='/adult/shorts'||pathname==='/shorts'||pathname==='/chat'||pathname==='/challenges'||pathname==='/toys'||pathname==='/creator/shorts'||pathname.startsWith('/live/')||pathname.startsWith('/sports/live/'));
  return <>
    {showSections&&<PleziahSectionsNav/>}
    <Routes>
      <Route path="/" element={<PleziahHomePage/>}/>
      <Route path="/central-admin/*" element={<AdminDashboard/>}/>
      <Route path="/dash/*" element={<AdminDashboard/>}/>
      <Route path="/adult" element={<PleziahAccessGate><PleziahPage/></PleziahAccessGate>}/>
      <Route path="/adult/shorts" element={<AdultShortsPage/>}/>
      <Route path="/shorts" element={<AdultShortsPage/>}/>
      <Route path="/chat" element={<PleziahAccessGate><PleziahChatPage/></PleziahAccessGate>}/>
      <Route path="/creator/shorts" element={<PleziahAccessGate><ShortsCreatorPage/></PleziahAccessGate>}/>
      <Route path="/challenges" element={<PleziahAccessGate><ChallengesPage/></PleziahAccessGate>}/>
      <Route path="/toys" element={<PleziahAccessGate><ToysPage/></PleziahAccessGate>}/>
      <Route path="/library" element={<PleziahAccessGate><LibraryPage/></PleziahAccessGate>}/>
      <Route path="/games" element={<SportsWorlds/>}/>
      <Route path="/world/*" element={<SportsWorlds/>}/>
      <Route path="/profile" element={<SportsWorlds/>}/>
      <Route path="/vip" element={<SportsWorlds/>}/>
      <Route path="/sports/*" element={<SportsWorlds/>}/>
      <Route path="/live/*" element={<SportsWorlds/>}/>
      <Route path="*" element={<PleziahHomePage/>}/>
    </Routes>
  </>;
}
export default function App(){return <BrowserRouter><AppRoutes/></BrowserRouter>}
