import styles from './TownWeather.module.css'

const WEATHER_ORDER = ['sunny', 'snow', 'rain'] as const
export type Weather = typeof WEATHER_ORDER[number]

const WEATHER = {
  sunny: { icon: '☀️', label: 'はれ' },
  rain: { icon: '☔', label: 'あめ' },
  snow: { icon: '❄️', label: 'ゆき' },
} satisfies Record<Weather, { icon: string; label: string }>

export function WeatherButton({ weather, onClick, className }: { weather: Weather; onClick: (next: Weather) => void; className?: string }) {
  const next = WEATHER_ORDER[(WEATHER_ORDER.indexOf(weather) + 1) % WEATHER_ORDER.length]
  return <button type="button" className={className} onClick={() => onClick(next)}
    aria-label={`おてんきは ${WEATHER[weather].label}。${WEATHER[next].label}に する`}>
    <span aria-hidden="true">{WEATHER[weather].icon}</span>
  </button>
}

export function WeatherOverlay({ weather, rainbow }: { weather: Weather; rainbow: boolean }) {
  if (weather === 'sunny' && !rainbow) return null
  return <div className={styles.overlay} data-weather={weather} aria-hidden="true">
    {weather !== 'sunny' && <><span className={styles.fall} /><span className={styles.fall} /></>}
    {rainbow && <span className={styles.rainbow} />}
  </div>
}
