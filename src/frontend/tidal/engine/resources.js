// Original 2.4 GLBs and height fields, decoded once from the supplied base64.
const offsets = {
 "bee_wild": [
  0,
  50404
 ],
 "boar_female": [
  50404,
  140704
 ],
 "boar_male": [
  140704,
  238000
 ],
 "deer": [
  238000,
  329652
 ],
 "deer_female": [
  329652,
  434096
 ],
 "deer_male": [
  434096,
  565520
 ],
 "eagle": [
  565520,
  718084
 ],
 "fox_female": [
  718084,
  801324
 ],
 "fox_male": [
  801324,
  884560
 ],
 "frog_wild": [
  884560,
  943276
 ],
 "goose_female": [
  943276,
  1022248
 ],
 "goose_male": [
  1022248,
  1101216
 ],
 "hare_wild": [
  1101216,
  1181100
 ],
 "hedgehog_female": [
  1181100,
  1307232
 ],
 "hedgehog_male": [
  1307232,
  1433360
 ],
 "ibex_female": [
  1433360,
  1522812
 ],
 "ibex_male": [
  1522812,
  1623256
 ],
 "mallard_female": [
  1623256,
  1701736
 ],
 "mallard_male": [
  1701736,
  1782504
 ],
 "monarch_female": [
  1782504,
  1933648
 ],
 "monarch_male": [
  1933648,
  2087044
 ],
 "monarch_pupa": [
  2087044,
  2107800
 ],
 "monarch_young": [
  2107800,
  2199972
 ],
 "mouse_female": [
  2199972,
  2281900
 ],
 "mouse_male": [
  2281900,
  2363824
 ],
 "otter": [
  2363824,
  2427920
 ],
 "otter_female": [
  2427920,
  2554956
 ],
 "otter_male": [
  2554956,
  2681976
 ],
 "pheasant_female": [
  2681976,
  2762648
 ],
 "pheasant_male": [
  2762648,
  2854348
 ],
 "quail_female": [
  2854348,
  2934936
 ],
 "quail_male": [
  2934936,
  3015520
 ],
 "squirrel_female": [
  3015520,
  3101788
 ],
 "squirrel_male": [
  3101788,
  3188052
 ],
 "swallow_female": [
  3188052,
  3309036
 ],
 "swallow_male": [
  3309036,
  3434552
 ],
 "trout_female": [
  3434552,
  3567952
 ],
 "trout_male": [
  3567952,
  3705464
 ],
 "wolf_female": [
  3705464,
  3857768
 ],
 "wolf_male": [
  3857768,
  4010040
 ],
 "actor-0": [
  4010040,
  4101692
 ],
 "actor-1": [
  4101692,
  4165788
 ],
 "actor-2": [
  4165788,
  4318352
 ],
 "height-1739": [
  4318352,
  4461824
 ],
 "height-1933": [
  4461824,
  4605296
 ],
 "height-4721": [
  4605296,
  4748768
 ],
 "height-4917": [
  4748768,
  4892240
 ],
 "height-6047": [
  4892240,
  5035712
 ],
 "height-7216": [
  5035712,
  5179184
 ],
 "demo": [
  5179184,
  5423077
 ]
}
let bytes
export async function preload(url) {
 const response = await fetch(url + "tidal/valley-9ece12d93f93.bin")
 if (!response.ok) throw Error("Missing valley data")
 bytes = await response.arrayBuffer()
 if (bytes.byteLength !== 5423077) throw Error("Incomplete valley data")
}
export function model(name) {
 return bytes.slice(...offsets[name])
}
export function heights(seed){
 const region=offsets['height-'+seed]
 return region ? new Uint8Array(bytes,region[0],region[1]-region[0]) : null
}
export function demoMap(){
 return JSON.parse(new TextDecoder().decode(model('demo')))
}
