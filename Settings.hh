#ifndef Settings_hh
#define Settings_hh


#include "Structs.hh"


/** \file
 * Contains a class to store all the game settings that do not change
 * during a game, except the names of the players.
 */


/**
 * Stores most of the game settings.
 */
class Settings {

public:

  /**
   * Returns a string with the game name and version.
   */
  static string version ();

  /**
   * Returns the number of players in the game.
   */
  int num_players () const;

  /**
   * Returns the number of rounds a match lasts.
   */
  int num_rounds () const;

  /**
   * Returns the number of rows of the board.
   */
  int board_rows () const;

  /**
   * Returns the number of columns of the board.
   */
  int board_cols () const;

  /**
   * Returns the initial number of warriors of each player.
   */
  int num_ini_warriors_per_player () const;

  /**
   * Returns the number of medicines on the board at the end of each round.
   */
  int num_medicines () const;

  /**
   * Returns the maximum (and initial) number of life points of a Beatrix.
   */
  int max_life () const;

  /**
   * Returns the life points a Beatrix gets for each medicine collected by her player.
   */
  int medicine_life () const;

  /**
   * Returns the life points a Beatrix loses when she attacks an enemy
   * (ORen, Vernita, Budd or Elle) without having the corresponding weapon.
   */
  int damage_no_weapon () const;

  /**
   * Returns the life points a Beatrix loses when she loses a combat against another Beatrix.
   */
  int damage_beatrix_combat () const;

  /**
   * Returns the life points a Beatrix loses when she attacks Bill without the book,
   * when she loses a combat against Bill, or when Bill attacks her.
   */
  int damage_bill () const;

  /**
   * Returns the number of rounds a dead Beatrix is absent from the board.
   */
  int rounds_to_revive () const;

  /**
   * Bill and the enemies only move (and attack) in the rounds r
   * such that r % villains_move_period() == 0.
   */
  int villains_move_period () const;

  /**
   * Returns the points obtained for each killed warrior.
   */
  int points_for_killing_warrior () const;

  /**
   * Returns the points obtained for each killed enemy (ORen, Vernita, Budd or Elle).
   */
  int points_for_killing_enemy () const;

  /**
   * Returns the points obtained for killing Bill.
   */
  int points_for_killing_bill () const;

  /**
   * Returns the points obtained for each owned cell at the end of a round.
   */
  int points_per_owned_cell () const;

  /**
   * Returns whether pl is a valid player identifier.
   */
  bool player_ok (int pl) const;

  /**
   * Returns whether (i, j) is a position inside the board.
   */
  bool pos_ok (int i, int j) const;

  /**
   * Returns whether p is a position inside the board.
   */
  bool pos_ok (Pos p) const;

  //////// STUDENTS DO NOT NEED TO READ BELOW THIS LINE ////////

private:

  friend class Info;
  friend class Board;
  friend class Game;
  friend class SecGame;
  friend class Player;

  int NUM_PLAYERS;
  int NUM_ROUNDS;
  int BOARD_ROWS;
  int BOARD_COLS;
  int NUM_INI_WARRIORS_PER_PLAYER;
  int NUM_MEDICINES;
  int MAX_LIFE;
  int MEDICINE_LIFE;
  int DAMAGE_NO_WEAPON;
  int DAMAGE_BEATRIX_COMBAT;
  int DAMAGE_BILL;
  int ROUNDS_TO_REVIVE;
  int VILLAINS_MOVE_PERIOD;
  int POINTS_FOR_KILLING_WARRIOR;
  int POINTS_FOR_KILLING_ENEMY;
  int POINTS_FOR_KILLING_BILL;
  int POINTS_PER_OWNED_CELL;

  /**
   * Reads the settings from a stream.
   */
  static Settings read_settings (istream& is);

  bool ok () const;
};


inline string Settings::version () {
  return "KillBill 1.0";
}

inline int Settings::num_players                 () const { return NUM_PLAYERS;                 }
inline int Settings::num_rounds                  () const { return NUM_ROUNDS;                  }
inline int Settings::board_rows                  () const { return BOARD_ROWS;                  }
inline int Settings::board_cols                  () const { return BOARD_COLS;                  }
inline int Settings::num_ini_warriors_per_player () const { return NUM_INI_WARRIORS_PER_PLAYER; }
inline int Settings::num_medicines               () const { return NUM_MEDICINES;               }
inline int Settings::max_life                    () const { return MAX_LIFE;                    }
inline int Settings::medicine_life               () const { return MEDICINE_LIFE;               }
inline int Settings::damage_no_weapon            () const { return DAMAGE_NO_WEAPON;            }
inline int Settings::damage_beatrix_combat       () const { return DAMAGE_BEATRIX_COMBAT;       }
inline int Settings::damage_bill                 () const { return DAMAGE_BILL;                 }
inline int Settings::rounds_to_revive            () const { return ROUNDS_TO_REVIVE;            }
inline int Settings::villains_move_period        () const { return VILLAINS_MOVE_PERIOD;        }
inline int Settings::points_for_killing_warrior  () const { return POINTS_FOR_KILLING_WARRIOR;  }
inline int Settings::points_for_killing_enemy    () const { return POINTS_FOR_KILLING_ENEMY;    }
inline int Settings::points_for_killing_bill     () const { return POINTS_FOR_KILLING_BILL;     }
inline int Settings::points_per_owned_cell       () const { return POINTS_PER_OWNED_CELL;       }

inline bool Settings::player_ok (int pl) const {
  return pl >= 0 and pl < num_players();
}

inline bool Settings::pos_ok (int i, int j) const {
  return i >= 0 and i < board_rows() and j >= 0 and j < board_cols();
}

inline bool Settings::pos_ok (Pos p) const {
  return pos_ok(p.i, p.j);
}

inline bool Settings::ok () const {
  if (num_players() != 4) return false;
  return true;
}

#endif
