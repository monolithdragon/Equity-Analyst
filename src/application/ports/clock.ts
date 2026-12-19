/** Az idő forrása. Port, hogy a tesztek rögzített időponttal futhassanak. */
export interface Clock {
  now(): Date;
}
