import type { CharacterId } from './characters'
import archer from './art/archer.webp'
import automaton from './art/automaton.webp'
import bard from './art/bard.webp'
import dragon from './art/dragon.webp'
import elk from './art/elk.webp'
import falconer from './art/falconer.webp'
import knight from './art/knight.webp'
import priestess from './art/priestess.webp'
import sentinel from './art/sentinel.webp'
import shadow from './art/shadow.webp'
import spider from './art/spider.webp'
import storm from './art/storm.webp'
import whelp from './art/whelp.webp'

export const CHARACTER_ART: Readonly<Record<CharacterId, string>> = {
  archer, automaton, bard, dragon, elk, falconer, knight, priestess, sentinel, shadow, spider, storm, whelp,
}
