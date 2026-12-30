//////// STUDENTS DO NOT NEED TO READ BELOW THIS LINE ////////

#ifndef Info_hh
#define Info_hh


#include "Settings.hh"
#include "State.hh"


/**
 * Contains a class to store most of the information of the game.
 */


/**
 * Stores all the information of the game,
 * except the vector of names and the random generator of the board.
 */
class Info : public Settings, public State {

  friend class Game;
  friend class SecGame;

public:

  /**
   * Returns the cell defined by the char c.
   */
  inline static Cell char2Cell (char c) {
    Cell cell; // (Corridor, -1, -1, false, -1, -1) by default
    switch (c) {
    case '.':
      cell.type = Corridor;
      break; // empty cell
    case 'W':
      cell.type = Wall;
      break;
    case '0':
    case '1':
    case '2':
    case '3':
      cell.type = Corridor;
      cell.owner = c - '0';
      break;
    default:
      _my_assert(false, string(1, c) + " in grid definition.");
    }
    return cell;
  }

  /**
   * Reads the grid of the board, the units, the medicines and the weapons.
   * Should fill the same data structures as a board generator.
   */
  void read_grid (istream& is) {
    for (auto x : nb_cells) _my_assert(x == 0, "nb_cells should be empty when starting to read_grid");

    // Read grid with corridors and walls
    string l;
    is >> l >> l; // Read 1st and 2nd line of column labels.

    grid = vector< vector<Cell> >(board_rows(), vector<Cell>(board_cols()));

    for (int i = 0; i < board_rows(); ++i) {
      string s;
      is >> l >> s; // Read row label in l and row in s.
      _my_assert((int)s.size() == board_cols(),
                 "The read map has a line with incorrect length.");
      for (int j = 0; j < board_cols(); ++j) {
        grid[i][j] = char2Cell(s[j]);
        if (grid[i][j].owner != -1) ++nb_cells[grid[i][j].owner];
      }
    }

    // Read units
    is >> l; _my_assert(l == "units", "Expected 'units' in grid format.");
    int num; is >> num;
    for (int k = 0; k < 10; ++k) is >> l; // Read header
    units.clear();
    for (int k = 0; k < num; ++k) {
      char type;
      int id, pl, row, col, alive, life, revive;
      string weapons, killed;
      is >> type >> id >> pl >> row >> col >> alive >> life >> revive >> weapons >> killed;
      _my_assert(char2UnitType(type) != -1, "Wrong type of unit in grid format.");
      _my_assert(id == int(units.size()), "Units should be listed in order of identifier.");
      _my_assert(int(weapons.size()) == NUM_WEAPON_TYPES, "Wrong weapons field.");
      _my_assert(int(killed.size())  == NUM_ENEMY_TYPES,  "Wrong killed field.");
      units.push_back(Unit(UnitType(char2UnitType(type)), id, pl, Pos(row, col), alive,
                           life, revive, string2bools(weapons), string2bools(killed)));
      if (alive) {
        _my_assert(pos_ok(row, col), "Unit placed out of board.");
        _my_assert(grid[row][col].is_empty(), "Unit placed in non-empty cell.");
        grid[row][col].id = id;
      }
      if (type == 'w') player2warriors[pl].insert(id);
    }

    // Read medicines
    is >> l; _my_assert(l == "medicines", "Expected 'medicines' in grid format.");
    is >> num;
    is >> l >> l; // Read "row column"
    for (int k = 0; k < num; ++k) {
      int row, col;
      is >> row >> col;
      _my_assert(pos_ok(row, col), "Medicine placed out of board.");
      _my_assert(grid[row][col].is_empty(), "Medicine placed in non-empty cell.");
      grid[row][col].medicine = true;
    }

    // Read weapons
    is >> l; _my_assert(l == "weapons", "Expected 'weapons' in grid format.");
    is >> num;
    is >> l >> l >> l >> l; // Read "type player row column"
    for (int k = 0; k < num; ++k) {
      int w, pl, row, col;
      is >> w >> pl >> row >> col;
      _my_assert(weapon_ok(w), "Wrong weapon type.");
      _my_assert(player_ok(pl), "Wrong weapon player.");
      _my_assert(pos_ok(row, col), "Weapon placed out of board.");
      _my_assert(grid[row][col].is_empty(), "Weapon placed in non-empty cell.");
      grid[row][col].weapon = w;
      grid[row][col].weapon_player = pl;
    }
  }

  /**
   * Checks invariants are preserved.
   */
  bool ok() const;
};


#endif
