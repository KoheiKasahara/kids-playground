export const COMPOST = ['composter', 'compost_one', 'compost_two', 'compost_ready'] as const
/** 山盛りになったら骨粉をひとつ取り出せる。 */
export const COMPOST_BLOCKS = COMPOST.map((id, level) => ({
  id, compost: level, label: ['コンポスター', 'やさい 1この コンポスター', 'やさい 2この コンポスター', 'できあがった コンポスター'][level],
  color: ['#966538', '#977747', '#897145', '#b4a379'][level], emoji: '🪣', width: 0.92, height: 0.85,
  ...(level ? { hidden: true, pickAs: 'composter' } : {}),
}))
export const MAX_MEAL = 999
