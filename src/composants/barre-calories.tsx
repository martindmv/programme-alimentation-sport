import type { AlimentMange } from '../alimentation/journee'
import { formaterNombre } from '../format'
import { couleurAliment } from './pastille'

/**
 * La barre des calories du jour : un segment par aliment mangé, à sa couleur,
 * large de sa part de l'objectif. Le reste de la barre est ce qu'il reste à manger.
 */
export function BarreCalories({ aliments, objectifKcal }: { aliments: readonly AlimentMange[]; objectifKcal: number }) {
  const total = aliments.reduce((somme, a) => somme + a.kcal, 0)
  // Au-delà de l'objectif, la barre est pleine et chaque segment garde sa proportion.
  const echelle = Math.max(objectifKcal, total)

  return (
    <div
      class="barre-calories"
      role="img"
      aria-label={`${formaterNombre(total)} kcal mangées sur ${formaterNombre(objectifKcal)}`}
    >
      {aliments.map((aliment) => {
        const couleur = couleurAliment(aliment.nom)
        return (
          <span
            key={aliment.cle}
            class={couleur ? 'segment' : 'segment neutre'}
            style={{ width: `${(aliment.kcal / echelle) * 100}%`, ...(couleur && { '--couleur': couleur }) }}
          />
        )
      })}
    </div>
  )
}
