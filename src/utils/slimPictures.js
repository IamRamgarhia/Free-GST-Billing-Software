// v1.10.90 (ERR-122) - once after the app opens: pictures saved before this
// version that are too big for an invoice (a phone photo of a stamp) are made
// smaller, still sharp where they print - the job of the
// shrink-invoice-pictures.ps1 fix sent to a user, now done by the app itself.
// - Your business and each company's details (logo, signature, stamp): a big
//   one there went inside every invoice saved.
// - The pictures saved invoices point at (<books>/pictures), same kind, same name.
// Nothing is lost: the daily backups keep the old pictures.
import { getProfile, saveProfile, getAllProfiles, saveBusinessProfile, getPicturesToSlim, saveSlimPicture } from '../store';
import { slimPicture, slimStoredPicture } from './shrinkPicture';

const FIELDS = ['logo', 'signature', 'stamp'];
const TRIED = 'fgsb_pictures_tried'; // pictures that could not be made small enough

async function slimProfile(p) {
  if (!p) return null;
  let out = null;
  for (const f of FIELDS) {
    const next = await slimPicture(p[f], f);
    if (next !== p[f]) out = { ...(out || p), [f]: next };
  }
  return out;
}

async function slimStored() {
  const { names = [] } = await getPicturesToSlim();
  let tried = [];
  try { tried = JSON.parse(localStorage.getItem(TRIED) || '[]'); } catch { /* start again */ }
  for (const name of names.filter((n) => !tried.includes(n))) {
    const kind = name.endsWith('.png') ? 'png' : 'jpeg';
    const dataUrl = await slimStoredPicture(`/api/pictures/${name}`, kind);
    if (dataUrl) await saveSlimPicture(name, dataUrl);
    else tried = [...tried, name];
  }
  localStorage.setItem(TRIED, JSON.stringify(tried.slice(-50)));
}

// Returns the business details with smaller pictures when they changed, else null.
export async function slimSavedPictures() {
  const live = await slimProfile(await getProfile());
  if (live) await saveProfile(live);
  for (const company of await getAllProfiles()) {
    const slim = await slimProfile(company);
    if (slim) await saveBusinessProfile(slim);
  }
  await slimStored();
  return live;
}
