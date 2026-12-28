import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import SportsWorlds from './pages/SportsWorlds';
import AdminDashboard from './pages/AdminDashboard';
import AdultShortsPage from './pages/AdultShortsPage';
import ShortsCreatorPage from './pages/ShortsCreatorPage';
import ChallengesPage from './pages/ChallengesPage';
import ToysPage from './pages/ToysPage';
import LibraryPage from './pages/LibraryPage';
import CreatorDiscoveryPage from './pages/CreatorDiscoveryPage';
import { PleziahPage } from './pages/PleziahHub';
import SocialHome from './pages/SocialHome';
import ConversationsPage from './pages/ConversationsPage';
import CompanionChatPage from './pages/CompanionChatPage';
import NotificationsPage from './pages/NotificationsPage';
import MatchDiscoveryPage from './pages/MatchDiscoveryPage';
import LiveRoomPage from './pages/LiveRoomPage';
import AuthCallback from './pages/AuthCallback';
import PleziahSectionsNav from './components/PleziahSectionsNav';
import PleziahPresence from './components/PleziahPresence';
import './pleziah-v5.css';
import './social.css';
import './social-extra.css';

function AppRoutes(){
 const {pathname}=useLocation();
 const isAdmin=pathname.startsWith('/central-admin')||pathname.startsWith('/dash');
 const showPresence=!isAdmin&&pathname!=='/auth/callback';
 const showNav=showPresence&&pathname!=='/adult/shorts';
 return <>{showNav&&<PleziahSectionsNav/>}{showPresence&&<PleziahPresence/>}<Routes>
  <Route path="/" element={<SocialHome/>}/>
  <Route path="/auth/callback" element={<AuthCallback/>}/>
  <Route path="/conversations" element={<ConversationsPage/>}/>
  <Route path="/companion-chat" element={<CompanionChatPage/>}/>
  <Route path="/notifications" element={<NotificationsPage/>}/>
  <Route path="/discover" element={<MatchDiscoveryPage/>}/>
  <Route path="/live/create" element={<LiveRoomPage/>}/>
  <Route path="/central-admin/*" element={<AdminDashboard/>}/>
  <Route path="/dash/*" element={<AdminDashboard/>}/>
  <Route path="/adult" element={<PleziahPage/>}/>
  <Route path="/models" element={<CreatorDiscoveryPage/>}/>
  <Route path="/models/:username" element={<CreatorDiscoveryPage/>}/>
  <Route path="/adult/shorts" element={<AdultShortsPage/>}/>
  <Route path="/creator/shorts" element={<ShortsCreatorPage/>}/>
  <Route path="/challenges" element={<ChallengesPage/>}/>
  <Route path="/toys" element={<ToysPage/>}/>
  <Route path="/library" element={<LibraryPage/>}/>
  <Route path="/games" element={<SportsWorlds/>}/>
  <Route path="*" element={<SocialHome/>}/>
 </Routes></>;
}
export default function App(){return <BrowserRouter><AppRoutes/></BrowserRouter>}