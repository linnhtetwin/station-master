import test from 'node:test'
import {railways} from './random.mjs'

test('no crashes on random railways with many trains, set 1',()=>railways(7,20))
