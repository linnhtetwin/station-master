import test from 'node:test'
import {shifts} from './signalbox-helpers.mjs'

test('random railways around the station never crash or seize up, set 3',()=>shifts(4021,8))
