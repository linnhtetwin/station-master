import test from 'node:test'
import {railways} from './random.mjs'

test('no crashes on random railways with many trains, set 2',()=>railways(1234,20))
