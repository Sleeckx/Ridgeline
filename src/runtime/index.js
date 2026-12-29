// The published v0.7.0 world and terrain are newer than the v0.6.6
// authoring sources in the clone. Use the shipped modules with their
// matching shaders, height maps and water textures for both render paths.
export {p as lightAt,q as sendTrack,r as tireMoisture,s as makeWorld} from './renderer.js'
import {route} from '../tracks.js'
import {da as runoff,ea as falls,_ as wet} from './landscape.js'
export {ac as cloudVolume,K as millracePoint} from './landscape.js'
export const sprayRunoff=route?(t,s)=>route.moisture(s,t):runoff
export const wetZone=route?()=>1:wet
export const fallsSound=route?.surf||falls
