// run any of the ride checks on another board: BOARD=ghost node --import ./test/board.mjs test/lessons.mjs
import { wax, BOARDS } from '../docs/js/boards.js'; if (process.env.BOARD) { if (!BOARDS[process.env.BOARD]) throw new Error('no such board'); wax(process.env.BOARD); }
