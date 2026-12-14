import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import SportsWorlds from './pages/SportsWorlds';
import AdminDashboard from './pages/AdminDashboard';
import AdultShortsPage from './pages/AdultShortsPage';
import ShortsCreatorPage from './pages/ShortsCreatorPage';
import ChallengesPage from './pages/ChallengesPage';
import ToysPage from './pages/ToysPage';
import PleziahSectionsNav from './components/PleziahSectionsNav';
import './pleziah-v5.css';

function AppRoutes(){
  const {pathname}=useLocation();
  const showSections=pathname==='/adult'||pathname.startsWith('/adult/')||pathname==='/challenges'||pathname==='/toys'||pathname==='/creator/shorts'||pathname.startsWith('/live/')||pathname.startsWith('/sports/live/');
  return <>
    {showSections&&<PleziahSectionsNav/>}
    <Routes>
      <Route path="/central-admin/*" element={<AdminDashboard/>}/>
      <Route path="/dash/*" element={<AdminDashboard/>}/>
      <Route path="/adult/shorts" element={<AdultShortsPage/>}/>
      <Route path="/creator/shorts" element={<ShortsCreatorPage/>}/>
      <Route path="/challenges" element={<ChallengesPage/>}/>
      <Route path="/toys" element={<ToysPage/>}/>
      <Route path="*" element={<SportsWorlds/>}/>
    </Routes>
  </>;
}
export default function App(){return <BrowserRouter><AppRoutes/></BrowserRouter>}
