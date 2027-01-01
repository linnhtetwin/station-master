import test from 'node:test'
import {shifts} from './signalbox-helpers.mjs'

test('random railways around the station never crash or seize up, set 1',()=>shifts(11,8))
