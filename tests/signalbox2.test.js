import test from 'node:test'
import {shifts} from './signalbox-helpers.mjs'

test('random railways around the station never crash or seize up, set 2',()=>shifts(77,8))
