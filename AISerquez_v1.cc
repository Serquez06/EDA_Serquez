#include "Player.hh"


/**
 * Write the name of your player && save this file
 * with the same name && .cc extension.
 */
#define PLAYER_NAME Serquez_v1


struct PLAYER_NAME : public Player {

  /**
   * Factory: returns a new instance of this class.
   * Do not modify this function.
   */
  static Player* factory () {
    return new PLAYER_NAME;
  }

  /**
   * Types && attributes for your player can be defined here.
   */

  const vector<Dir> dirs = {Down, Right, Up, Left};

  vector<vector<int>> bfs(const vector<Pos>& search) {
    vector<vector<int>> dist(board_rows(), vector<int>(board_cols(), -1));
    queue<Pos> q;

    for (Pos s : search) {
      if (pos_ok(s) && dist[s.i][s.j] == -1) {
        dist[s.i][s.j] = 0;
        q.push(s);
      }
    }

    while (not q.empty()) {
      Pos p = q.front();
      q.pop();
      for (Dir d : dirs) {
        Pos n = p + d;
        if (pos_ok(n) && cell(n).type != Wall && dist[n.i][n.j] == -1) {
          dist[n.i][n.j] = dist[p.i][p.j] + 1;
          q.push(n);
        }
      }
    }
    return dist;
  }

  bool bea_enter (Pos p, const Unit& b) {
    if (!pos_ok(p)) return false;
    if((close_rival(p,Bill) && (round() % villains_move_period() == 0)) || strong_bea_near(p, b.life)) return false;
    Cell c = cell(p);
    if (c.type == Wall) return false;
    if (c.id == -1) return true;               

    Unit o = unit(c.id);

    if (is_enemy(o.type) && o.player == me()) return b.has_weapon(weapon_for(o.type));
    if (o.type == Bill) return b.has_weapon(Book) && b.has_killed_all_enemies();
    if (o.type == Warrior && o.player != me())return true;

    return false;
  }

  bool warr_enter (Pos p) {
    if (!pos_ok(p)) return false;
    for(int e=ORen;e<=Elle;++e){
      if(close_rival(p,(UnitType)e) && (round() % villains_move_period() == 0)) return false;
    }
    Cell c = cell(p);
    return c.type == Corridor && (c.id == -1 || rival_troop(p,Warrior)) && c.weapon == -1;
  }

  bool rival_troop(Pos p, const UnitType& t){
    if(!pos_ok(p)) return false;
    Cell c=cell(p);
    if(c.id==-1) return false;
    Unit u=unit(c.id);
    return u.type==t && u.player!=me();
  }

  bool close_rival(Pos p,const UnitType& t){
    for (Dir d : dirs)
      if (rival_troop(p + d,t)) return true;
    return false;
  }

  bool close_rival(Pos p,const UnitType& t, Dir& dir){
    for (Dir d : dirs)
      if (rival_troop(p + d,t)){
        dir=d;
        return true;
      }
    return false;
  }

  bool all_weapons(){
    for(int w=Katana; w<=Book;++w){
      if(!has_weapon(me(),WeaponType(w))) return false;
    }
    return true;
  }

  bool strong_bea_near (Pos p, int h) {
    for (Dir d : dirs) {
      Pos n = p + d;
      if (pos_ok(n)) {
        Cell c = cell(n);
        if (c.id != -1) {
          Unit o = unit(c.id);
          if (o.type == Beatrix and o.player != me() and o.life > h)
            return true;
        }
      }
    }
    return false;
  }

  /**
   * Play method, invoked once per each round.
   */
  virtual void play () {
    double st = status(me());
    if (st >= 0.9) return;
    
    vector<int> ws=warriors(me());
    Unit b=unit(beatrix(me()));

    vector<Pos> search_warr;
    vector<Pos> search_bea;

    for (int i = 0; i < board_rows(); ++i) {
      for (int j = 0; j < board_cols(); ++j) {
        Pos aux(i, j);
        Cell c = cell(aux);
        if(!unit(bill()).alive){
            if (c.id == -1 && c.weapon == -1 && (c.owner != me() || c.medicine)) {
              if(c.medicine && b.life<100) search_warr.push_back(aux);
              search_bea.push_back(aux);
            }
            else if (c.id != -1) {
              Unit u = unit(c.id);
              if (u.type==Warrior && u.player!=me()){
                search_warr.push_back(aux);
              }
              else if (is_enemy(u.type) && u.player == me() && b.has_weapon(weapon_for(u.type))) {
                search_bea.push_back(aux);
              }
              else if(u.type==Bill && b.has_killed_all_enemies()){
                search_bea.push_back(aux);
              }
            }
        }
        if(all_weapons()){
          if (c.type != Wall) {
            if (c.id == -1 && c.weapon == -1 && c.medicine && b.life<100) search_warr.push_back(aux);
            else if (c.id != -1) {
              Unit u = unit(c.id);
              if (u.type==Warrior && u.player!=me()){
                search_warr.push_back(aux);
              }
              else if (is_enemy(u.type) && u.player == me() && b.has_weapon(weapon_for(u.type))) {
                search_bea.push_back(aux);
              }
              else if(u.type==Bill && b.has_killed_all_enemies()){
                search_bea.push_back(aux);
              }
            }
          }
        }
        else {
          if (c.type != Wall) { 
            if (c.id == -1 && c.weapon == -1 && c.medicine && b.life<100) search_warr.push_back(aux);
            else if (c.weapon != -1 && c.weapon_player == me()) {
              search_bea.push_back(aux);
            }
            else if (c.id != -1) {
              Unit u = unit(c.id);
              if (u.type==Warrior && u.player!=me()){
                search_warr.push_back(aux);
              }
              else if (is_enemy(u.type) && u.player == me() && b.has_weapon(weapon_for(u.type))) {
                search_bea.push_back(aux);
              }
            }
          }
        }
      }
    }

    vector<vector<int>> dist_warr=bfs(search_warr);
    vector<vector<int>> dist_bea=bfs(search_bea);

    for (int id : ws) {
      Pos pos = unit(id).pos;
      Dir best = Down;
      int bestScore = 0;
      for (Dir d : dirs) {
        Pos next = pos + d;
        if(warr_enter(next) && dist_warr[next.i][next.j]!=-1 && !close_rival(next,Warrior)){   
          if(dist_warr[next.i][next.j]==dist_warr[pos.i][pos.j]){
            if(bestScore==0){ 
              bestScore=1;
              best=d;
            }
          }
          else if(dist_warr[next.i][next.j]<dist_warr[pos.i][pos.j]){
            if(bestScore<=1){
              bestScore=2;
              best=d;
            }
          }
          if(rival_troop(next,Warrior)){
            if(bestScore<=2){
              bestScore=3;
              best=d;
            }
          }
        }
      }
      if (bestScore > 0) move(id, best);
    }
    if(b.alive){
      Pos pos=b.pos;
      Dir best = Down;
      int bestScore = 0;
      for (Dir d : dirs) {
        Pos next = pos + d;
        if(bea_enter(next,b) && dist_bea[next.i][next.j]!=-1){
          if(dist_bea[next.i][next.j]==dist_bea[pos.i][pos.j]){
            if(bestScore==0){ 
              bestScore=1;
              best=d;
            }
          }
          else if(dist_bea[next.i][next.j]<dist_bea[pos.i][pos.j]){
            if(bestScore<=1){
              bestScore=2;
              best=d;
            }
          }
        }
      }
      if (bestScore > 0) move(me(), best);
      else{
        Dir d;
        if(close_rival(pos,Bill,d)){
          if(bea_enter(pos+(Dir)((d+1)%4),b))move(me(),(Dir)((d+1)%4));
          else if(bea_enter(pos+(Dir)((d+2)%4),b))move(me(),(Dir)((d+2)%4));
          else if(bea_enter(pos+(Dir)((d+3)%4),b))move(me(),(Dir)((d+3)%4));
        }
      }
    }
  }

};


/**
 * Do not modify the following line.
 */
RegisterPlayer(PLAYER_NAME);
