import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import SportsWorlds from './pages/SportsWorlds';
import CreatorDiscoveryPage from './pages/CreatorDiscoveryPage';
import PostFeedPage from './pages/PostFeedPage';
import AdminDashboard from './pages/AdminDashboard';
import ModelMediaAdminPage from './pages/ModelMediaAdminPage';
import AdultShortsPage from './pages/AdultShortsPage';
import ShortsCreatorPage from './pages/ShortsCreatorPage';
import ChallengesPage from './pages/ChallengesPage';
import ToysPage from './pages/ToysPage';
import LibraryPage from './pages/LibraryPage';
import PleziahWalletPage from './pages/PleziahWalletPage';
import PleziahFinanceAdmin from './pages/PleziahFinanceAdmin';
import PleziahCheckoutReturn from './pages/PleziahCheckoutReturn';
import PleziahConversationsPage from './pages/PleziahConversationsPage';
import { PleziahPage } from './pages/PleziahHub';
import PleziahSectionsNav from './components/PleziahSectionsNav';
import './pleziah-v5.css';

function AppRoutes(){
  const {pathname}=useLocation();
  const showSections=(pathname==='/adult'||pathname==='/challenges'||pathname==='/toys'||pathname==='/creator/shorts'||pathname.startsWith('/live/')||pathname.startsWith('/sports/live/'));
  return <>
    {showSections&&<PleziahSectionsNav/>}
    <Routes>
      <Route path="/" element={<AdultShortsPage/>}/>
      <Route path="/central-admin/finance" element={<PleziahFinanceAdmin/>}/>
      <Route path="/central-admin/model-media" element={<ModelMediaAdminPage/>}/>
      <Route path="/central-admin/*" element={<AdminDashboard/>}/>
      <Route path="/dash/*" element={<AdminDashboard/>}/>
      <Route path="/wallet" element={<PleziahWalletPage/>}/>
      <Route path="/conversations" element={<PleziahConversationsPage/>}/>
      <Route path="/models" element={<CreatorDiscoveryPage/>}/>
      <Route path="/models/:username" element={<CreatorDiscoveryPage/>}/>
      <Route path="/posts" element={<PostFeedPage/>}/>
      <Route path="/chat/checkout-return" element={<PleziahCheckoutReturn/>}/>
      <Route path="/adult" element={<PleziahPage/>}/>
      <Route path="/adult/shorts" element={<AdultShortsPage/>}/>
      <Route path="/creator/shorts" element={<ShortsCreatorPage/>}/>
      <Route path="/roki" element={<ShortsCreatorPage/>}/>
      <Route path="/challenges" element={<ChallengesPage/>}/>
      <Route path="/toys" element={<ToysPage/>}/>
      <Route path="/library" element={<LibraryPage/>}/>
      <Route path="/games" element={<SportsWorlds/>}/>
      <Route path="*" element={<SportsWorlds/>}/>
    </Routes>
  </>;
}
export default function App(){return <BrowserRouter><AppRoutes/></BrowserRouter>}
