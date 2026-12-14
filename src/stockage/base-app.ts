import { ouvrirBase, type Base } from './base'

let base: Promise<Base> | undefined

/** La base de l'app, ouverte une seule fois. */
export function baseApp(): Promise<Base> {
  base ??= ouvrirBase()
  return base
}
