import {GITHUB_SHORTS,type GitHubShort} from './githubShorts';

// These are screen-name aliases for the recent model clips. Creators can replace
// the aliases when they claim a verified profile. They are not legal names.
export const MODEL_SCREEN_NAMES=[
 'Maya Luxe','Sofia Rose','Mia Velvet','Ava Moon','Bella Noir','Zara Bloom','Amara Sky','Naomi Vale','Luna Rae','Kiara Luxe','Chloe Star','Layla Rose','Nia Gold','Sasha Moon','Jade Velvet','Nina Ray','Mila Noir','Ella Blue','Talia Sun','Kira Vale','Ruby Luxe','Selena Rose','Ivy Sky','Ari Moon','Alina Star','Lila Gold','Jada Bloom','Vera Noir','Zoe Vale','Rhea Rose','Camille Sky','Sienna Moon','Gabriella Luxe','Celeste Ray','Adriana Blue','Leila Velvet'
] as const;
export type ModelClip=GitHubShort&{screenName:string};
const recent=[...GITHUB_SHORTS].sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt)).slice(0,36);
export const NEW_MODEL_SHORTS:ModelClip[]=recent.map((clip,index)=>({...clip,screenName:MODEL_SCREEN_NAMES[index]}));
export const MODEL_CLIPS_BY_FILE=new Map(NEW_MODEL_SHORTS.map(clip=>[clip.fileName,clip]));
