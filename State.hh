#ifndef State_hh
#define State_hh


#include "Structs.hh"
#include "Settings.hh"

/**
 * Contains a class to store the current state of a game.
 */


/**
 * Stores the game state.
 */
class State {

public:

  /**
   * Returns the current round.
   */
  int round () const;

  /**
   * Returns a copy of the cell at (i, j).
   */
  Cell cell (int i, int j) const;

  /**
   * Returns a copy of the cell at p.
   */
  Cell cell (Pos p) const;

  /**
   * Returns a copy of the unit with identifier id.
   */
  Unit unit (int id) const;

  /**
   * Returns the id of the Beatrix of player pl.
   */
  int beatrix (int pl) const;

  /**
   * Returns the ids of the warriors of player pl.
   */
  vector<int> warriors (int pl) const;

  /**
   * Returns the id of the enemy of type t (ORen, Vernita, Budd or Elle)
   * assigned to player pl.
   */
  int enemy (int pl, UnitType t) const;

  /**
   * Returns the id of Bill.
   */
  int bill () const;

  /**
   * Returns whether Bill is still alive.
   */
  bool bill_alive () const;

  /**
   * Returns the current life points of the Beatrix of player pl.
   */
  int life (int pl) const;

  /**
   * Returns whether the Beatrix of player pl has collected the weapon w.
   */
  bool has_weapon (int pl, WeaponType w) const;

  /**
   * Returns the position of the weapon w assigned to player pl,
   * or (-1, -1) if it has already been collected by her Beatrix.
   */
  Pos weapon (int pl, WeaponType w) const;

  /**
   * Returns the positions of the medicines on the board.
   */
  vector<Pos> medicines () const;

  /**
   * Returns whether the Beatrix of player pl has killed
   * the enemy of type t (ORen, Vernita, Budd or Elle).
   */
  bool enemy_killed (int pl, UnitType t) const;

  /**
   * Returns the number of warriors killed so far by player pl.
   */
  int warriors_killed (int pl) const;

  /**
   * Returns the current score of a player.
   */
  int score (int pl) const;

  /**
   * Returns the percentage of cpu time used so far, in the
   * range [0.0 - 1.0] or a value lesser than 0 if the player is dead.
   */
   // NOTE: only returns a sensible value in server executions.
   // In local executions the returned value is meaningless.
  double status (int pl) const;

  //////// STUDENTS DO NOT NEED TO READ BELOW THIS LINE ////////

private:

  friend class Info;
  friend class Board;
  friend class Game;
  friend class SecGame;
  friend class Player;

  vector< vector<Cell> >   grid;

  vector<int>              scr;          // score of each player
  vector<int>              w_killed;     // number of warriors killed by each player
  vector<int>              nb_cells;     // current number of cells owned by each player
  int                      bill_killer;  // player that killed Bill, -1 if Bill is alive

  vector<double>           stats; // -1 -> dead, 0..1 -> % of cpu time limit
  int                      rnd;

  // Ids: [0, 4) Beatrix of each player, then the warriors,
  // then the 16 enemies (4 per player, in order ORen, Vernita, Budd, Elle),
  // and finally Bill.
  vector<Unit>             units;
  vector< set<int> >       player2warriors;

  /**
   * Returns whether id is a valid unit identifier.
   */
  inline bool unit_ok (int id) const {
    return 0 <= id and id < int(units.size());
  }

  /**
   * Returns the number of players (to avoid depending on Settings).
   */
  inline int nb_players () const {
    return scr.size();
  }

  /**
   * Returns the number of warriors in the game.
   */
  inline int nb_warriors () const {
    return int(units.size()) - nb_players() - nb_players()*NUM_ENEMY_TYPES - 1;
  }

  /**
   * Returns the id of the first enemy.
   */
  inline int first_enemy_id () const {
    return nb_players() + nb_warriors();
  }

  inline bool player_id_ok (int pl) const {
    return pl >= 0 and pl < nb_players();
  }
};

inline int State::round () const {
  return rnd;
}

inline Cell State::cell (int i, int j) const {
  if (i >= 0 and i < (int)grid.size() and j >= 0 and j < (int)grid[i].size())
    return grid[i][j];
  else {
    cerr << "warning: cell requested for position " << Pos(i, j) << endl;
    return Cell();
  }
}

inline Cell State::cell (Pos p) const {
  return cell(p.i, p.j);
}

inline Unit State::unit (int id) const {
  if (not unit_ok(id)) {
    cerr << "warning: unit requested for identifier " << id << endl;
    return Unit();
  }
  else return units[id];
}

inline int State::beatrix (int pl) const {
  if (player_id_ok(pl)) return pl;
  cerr << "warning: beatrix requested for player " << pl << endl;
  return -1;
}

inline vector<int> State::warriors (int pl) const {
  if (player_id_ok(pl))
    return vector<int>(player2warriors[pl].begin(), player2warriors[pl].end());
  cerr << "warning: warriors requested for player " << pl << endl;
  return vector<int>();
}

inline int State::enemy (int pl, UnitType t) const {
  if (player_id_ok(pl) and is_enemy(t))
    return first_enemy_id() + NUM_ENEMY_TYPES*pl + (t - ORen);
  cerr << "warning: enemy requested for player " << pl << " and type " << t << endl;
  return -1;
}

inline int State::bill () const {
  return int(units.size()) - 1;
}

inline bool State::bill_alive () const {
  return bill_killer == -1;
}

inline int State::life (int pl) const {
  if (player_id_ok(pl)) return units[pl].life;
  cerr << "warning: life requested for player " << pl << endl;
  return -1;
}

inline bool State::has_weapon (int pl, WeaponType w) const {
  if (player_id_ok(pl) and weapon_ok(w)) return units[pl].weapons[w];
  cerr << "warning: has_weapon requested for player " << pl << " and weapon " << w << endl;
  return false;
}

inline Pos State::weapon (int pl, WeaponType w) const {
  if (not player_id_ok(pl) or not weapon_ok(w)) {
    cerr << "warning: weapon requested for player " << pl << " and weapon " << w << endl;
    return Pos(-1, -1);
  }
  for (int i = 0; i < (int)grid.size(); ++i)
    for (int j = 0; j < (int)grid[i].size(); ++j)
      if (grid[i][j].weapon == w and grid[i][j].weapon_player == pl) return Pos(i, j);
  return Pos(-1, -1);
}

inline vector<Pos> State::medicines () const {
  vector<Pos> res;
  for (int i = 0; i < (int)grid.size(); ++i)
    for (int j = 0; j < (int)grid[i].size(); ++j)
      if (grid[i][j].medicine) res.push_back(Pos(i, j));
  return res;
}

inline bool State::enemy_killed (int pl, UnitType t) const {
  if (player_id_ok(pl) and is_enemy(t)) return units[pl].enemies_killed[t - ORen];
  cerr << "warning: enemy_killed requested for player " << pl << " and type " << t << endl;
  return false;
}

inline int State::warriors_killed (int pl) const {
  if (player_id_ok(pl)) return w_killed[pl];
  cerr << "warning: warriors_killed requested for player " << pl << endl;
  return -1;
}

inline int State::score (int pl) const {
  if (player_id_ok(pl)) return scr[pl];
  cerr << "warning: score requested for player " << pl << endl;
  return -1;
}

inline double State::status (int pl) const {
  if (pl >= 0 and pl < (int)stats.size())
    return stats[pl];
  cerr << "warning: status requested for player " << pl << endl;
  return -2;
}

#endif
