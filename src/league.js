// League roles of players, Gym Leader of a type or Elite Four: their name, their badge icon (/league/<type or e4>.png), as a tag
// in the page or drawn on a canvas. A role is { r: 'gym', type } or { r: 'e4' }.

// the colour of each type, for a Gym Leader's tag
const LEAGUE_COL = {
    fire: '#f08030',
    water: '#4a8cf0',
    flying: '#9a86e8',
    ice: '#5cc8d8',
    dragon: '#6a3cf0',
    normal: '#a8a878',
    electric: '#e8c020',
    grass: '#5ab848',
    poison: '#a040a0',
    psychic: '#f85888',
    fighting: '#c03028',
    ground: '#e0c068',
    rock: '#b8a038',
    bug: '#a8b820',
    ghost: '#705898',
    dark: '#705848',
    steel: '#b8b8d0',
    fairy: '#ee99ac',
  },
  capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1),
  LEAGUE_TYPES = new Set(Object.keys(LEAGUE_COL)),
  isLeague = (role) => !!role && (role.r === 'e4' || (role.r === 'gym' && LEAGUE_TYPES.has(role.type))),
  leagueName = (role) => (isLeague(role) ? (role.r === 'e4' ? 'Elite Four' : `${capitalize(role.type)} Gym Leader`) : ''),
  leagueIconUrl = (role) => `/league/${role.r === 'e4' ? 'e4' : role.type}.png`;
/** The role as a tag element (badge icon, its name as tooltip), or null when it is not a league role. */
function leagueTag(role, small = false) {
  if (!isLeague(role)) return null;
  const tag = document.createElement('span');
  ((tag.className = `league ${role.r}${small ? ' small' : ''}`),
    (tag.title = leagueName(role)),
    role.r === 'gym' && tag.style.setProperty('--lc', LEAGUE_COL[role.type]));
  const icon = document.createElement('img');
  return ((icon.src = leagueIconUrl(role)), (icon.alt = leagueName(role)), (icon.draggable = false), tag.append(icon), tag);
}
// badge images, loaded once each (none outside a browser)
const iconCache = new Map(),
  leagueIcon = (role) => {
    const url = leagueIconUrl(role);
    let image = iconCache.get(url);
    return (!image && typeof Image < 'u' && ((image = new Image()), (image.src = url), iconCache.set(url, image)), image);
  };
/**
 * Draws the role's badge in a size x size square at (x, y), centred, keeping its proportions. Returns the width drawn: size, or 0
 * when there is nothing to draw yet (not a league role, or its image still loading).
 */
function drawLeague(context, role, x, y, size) {
  if (!isLeague(role)) return 0;
  const icon = leagueIcon(role);
  if (!icon?.complete || !icon.naturalWidth) return 0;
  const width = (size * icon.naturalWidth) / Math.max(icon.naturalWidth, icon.naturalHeight),
    height = (size * icon.naturalHeight) / Math.max(icon.naturalWidth, icon.naturalHeight);
  return (context.drawImage(icon, x + (size - width) / 2, y + (size - height) / 2, width, height), size);
}
export { LEAGUE_COL, drawLeague, isLeague, leagueName, leagueTag };
