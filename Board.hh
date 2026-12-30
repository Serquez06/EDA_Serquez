//////// STUDENTS DO NOT NEED TO READ BELOW THIS LINE ////////

#ifndef Board_hh
#define Board_hh


#include "Info.hh"
#include "Action.hh"
#include "Random.hh"


/**
 * Contains the Board class, with all the game information,
 * plus the names of the players and a random generator.
 */


/**
 * Manages a random generator and the information of the board.
 */
class Board : public Info, public Random_generator {

  friend class Game;
  friend class SecGame;

  vector<string> names;

  // Things to be done at the end of the current round.
  vector<int>           warriors_to_regenerate; // warrior ids
  vector<pair<int,int>> weapons_to_relocate;    // (weapon type, player)
  vector<int>           medicines_taken;        // medicines taken by each player
  int                   medicines_to_regenerate;

  /**
   * Checks whether initial fixed board is ok.
   */
  void check_is_good_initial_fixed_board () const;

  /**
   * Reads the generator method, and generates or reads the grid.
   */
  void read_generator_and_grid (istream& is) {
    string generator;
    is >> generator;
    if (generator == "FIXED") {
      read_grid(is);
      check_is_good_initial_fixed_board();
    }
    else if (generator == "RANDOM") generate_random_board();
    else                            _my_assert(false, "unknown generator " + generator);
  }

  /**
   * Tries to apply a move. Returns true if it could.
   */
  bool execute (const Command& m);

  /**
   * Moves the Beatrix u from her cell to the cell at np
   * (which has no unit), dealing with medicines and weapons.
   */
  void move_beatrix_to (Unit& u, const Pos& np);

  /**
   * Moves the warrior u from his cell to the cell at np
   * (which has no unit nor weapon), dealing with medicines.
   */
  void move_warrior_to (Unit& u, const Pos& np);

  /**
   * Removes the warrior with identifier id from the board.
   * It will be regenerated at the end of the round in the same player.
   */
  void kill_warrior (int id);

  /**
   * The Beatrix of player pl loses dmg life points. If her life points
   * become <= 0, she is removed from the board until she revives.
   */
  void damage_beatrix (int pl, int dmg);

  /**
   * Returns true with probability num/den.
   */
  bool random_event (int num, int den);

  /**
   * Combat between Beatrix of player pl and Bill (she has the book).
   */
  void combat_with_bill (int pl);

  /**
   * Combat between the Beatrix of players pl1 (attacker) and pl2.
   */
  void combat_between_beatrix (int pl1, int pl2);

  /**
   * Breadth-first search from all units that satisfy is_target, going only
   * through non-wall cells (units, medicines and weapons are ignored).
   * Returns, for each cell, its distance to the closest target (-1 if unreachable).
   */
  template <typename F>
  vector<vector<int>> distances_to_targets (F is_target);

  /**
   * Returns a direction (chosen at random among the valid ones) that takes
   * a villain at p one step closer to its closest target, according to dist.
   * The destination cell must contain either a target or no unit at all.
   * Returns -1 if there is none.
   */
  int villain_step (const Pos& p, const vector<vector<int>>& dist);

  /**
   * Moves Bill after all players have moved.
   */
  void move_bill ();

  /**
   * Moves the 16 enemies (in random order) after Bill has moved.
   */
  void move_enemies ();

  /**
   * Moves an alive enemy or Bill with identifier id to the adjacent cell
   * in direction d, which has no unit. A medicine or weapon on that cell
   * disappears and will reappear somewhere else at the end of the round.
   */
  void move_villain (int id, Dir d);

  /**
   * Returns whether p is an appropriate position to regenerate an object.
   * Should be empty and have no unit/item in the two surrounding squares.
   */
  bool is_good_pos_to_regen (const Pos& p) const;

  /**
   * Tries to get a random position which is good_pos_to_regen. If not, returns an empty position.
   * Note that there should always be empty positions in the board.
   */
  Pos get_random_pos_where_regenerate ();

  /**
   * Regenerates the killed warriors, revives Beatrix, regenerates medicines
   * and relocates weapons. Then updates life with the collected medicines.
   */
  void end_of_round_regeneration ();

  /**
   * Places a unit (already in units) on the board at position p.
   */
  void place_unit (int id, const Pos& p);

  /**
   * Update nb_cells vector so that it contains the number of cell possessed by each player.
   */
  void update_nb_cells ();

  /**
   * Update scr vector in order to contain the score of each player.
   */
  void update_score ();


  /////////////////////// BEGIN BOARD GENERATION ///////////////////////

  /**
   * Generates a board.
   */
  void generate_random_board ();

  /**
   * Randomly returns an empty pos.
   */
  Pos get_empty_pos ();

  /**
   * s_id identifies the current wall. Position should be not in border. Not already occupied by wall.
   * Num of adjacent cells of the current wall is <= 2.
   * No cell of other walls at distance <= 2 (so that corridors between walls have width >= 2).
   */
  bool pos_ok_for_wall (int s_id, const Pos& p);

  /**
   * No cell of any wall at distance <= 2.
   */
  bool pos_ok_for_initial_wall (const Pos& p);

  /**
   * Randomly looks for a position p not in border that fulfills pos_ok_for_initial_wall().
   * Returns false if none is found after a number of tries.
   */
  bool get_ok_pos_for_initial_wall (Pos& p);

  /**
   * Tries to randomly generate num_wall_cells cells of type Wall, adding walls until
   * there are enough. num_walls is the approximate number of walls (it determines their length).
   * Walls that end up too short are discarded. Sometimes it does not succeed and generates less.
   */
  void generate_all_walls (int num_wall_cells, int num_walls);

  /**
   * Tries to generate a wall of length with identifier s_id, made of 1 to 3 straight segments.
   * Returns the number of cells actually generated.
   */
  int generate_wall (int s_id, int length);

  /**
   * Returns the number of connected components of corridor cells.
   */
  int num_connected_components ();

  // Grid that stores the already generated walls. 0 means no wall. Otherwise, contains wall_ids.
  vector<vector<int>> wall_plan;

  vector<Dir> dir_permutation ();

  /////////////////////// END BOARD GENERATION ///////////////////////

public:

  /**
   * Construct a board by reading information from a stream.
   */
  Board (istream& is, int seed);

  /**
   * Returns the name of a player.
   */
  inline string name (int pl) const {
    _my_assert(player_ok(pl), "Player is not ok.");
    return names[pl];
  }

  /**
   * Prints the board settings to a stream.
   */
  void print_settings (ostream& os) const;

  /**
   * Prints the name players to a stream.
   */
  void print_names (ostream& os) const;

  /**
   * Prints the state of the board to a stream.
   */
  void print_state (ostream& os);

  /**
   * Prints the results and the names of the winning players.
   */
  void print_results () const;

  /**
   * Computes the next board aplying the given actions to the current board.
   * It also prints to os the actual actions performed.
   */
  void next (const vector<Action>& act, ostream& os);

};

#endif
