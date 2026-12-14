import { io } from 'socket.io-client';

export class MultiplayerClient {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.socket = null;
    this.selfId = null;
    this.connected = false;
  }

  connect(profile) {
    this.socket = io(window.location.origin, {
      path: '/socket.io',
      transports: ['websocket', 'polling']
    });

    this.socket.on('connect', () => {
      this.connected = true;
      this.selfId = this.socket.id;
      this.socket.emit('player:join', profile);
    });

    this.socket.on('world:init', (snap) => {
      this.selfId = snap.selfId;
      this.callbacks.onWorldInit?.(snap);
    });

    this.socket.on('player:joined', (p) => this.callbacks.onPlayerJoined?.(p));
    this.socket.on('player:moved', (p) => this.callbacks.onPlayerMoved?.(p));
    this.socket.on('players:batch', (list) => {
      for (const p of list) {
        if (p.id !== this.selfId) this.callbacks.onPlayerMoved?.(p);
      }
    });
    this.socket.on('player:left', (d) => this.callbacks.onPlayerLeft?.(d));
    this.socket.on('door:updated', (d) => this.callbacks.onDoorUpdated?.(d));
    this.socket.on('light:updated', (d) => this.callbacks.onLightUpdated?.(d));
    this.socket.on('seat:claimed', (d) => this.callbacks.onSeatClaimed?.(d));
    this.socket.on('seat:released', (d) => this.callbacks.onSeatReleased?.(d));
    this.socket.on('seat:denied', (d) => this.callbacks.onSeatDenied?.(d));
    this.socket.on('smartboard:updated', (d) => this.callbacks.onSmartboardUpdated?.(d));
    this.socket.on('auditorium:updated', (d) => this.callbacks.onAuditoriumUpdated?.(d));
    this.socket.on('basketball:updated', (d) => this.callbacks.onBasketballUpdated?.(d));
    this.socket.on('volleyball:updated', (d) => this.callbacks.onVolleyballUpdated?.(d));
    this.socket.on('visitors:updated', (d) => this.callbacks.onVisitorsUpdated?.(d));
    this.socket.on('school:log', (l) => this.callbacks.onSchoolLog?.(l));
    this.socket.on('bisleri:dispatched', (d) => this.callbacks.onBisleriDispatched?.(d));
    this.socket.on('bus:updated', (b) => this.callbacks.onBusUpdated?.(b));
    this.socket.on('bus:horn', () => this.callbacks.onBusHorn?.());
    this.socket.on('auditorium:dj', (d) => {
      this.callbacks.onDjUpdated?.(d);
      this.callbacks.onDjMode?.(d);
    });
    this.socket.on('pa:announced', (d) => this.callbacks.onPaAnnounced?.(d));
    this.socket.on('fireworks:launched', (d) => {
      this.callbacks.onFireworks?.(d);
      this.callbacks.onFireworksLaunched?.(d || { x: 0, y: 12, z: 0 });
    });
    this.socket.on('weather:updated', (d) => this.callbacks.onWeatherUpdated?.(d));
    this.socket.on('ghost:scores', (s) => this.callbacks.onGhostScores?.(s));
    this.socket.on('art:drawn', (s) => this.callbacks.onArtDrawn?.(s));
    this.socket.on('antigrav:updated', (d) => this.callbacks.onAntiGravUpdated?.(d));
    this.socket.on('alarm:updated', (d) => this.callbacks.onAlarmUpdated?.(d));
    this.socket.on('polaroid:pinned', (list) => this.callbacks.onPolaroidsUpdated?.(list));
    this.socket.on('balloon:thrown', (b) => this.callbacks.onBalloonThrown?.(b));
    this.socket.on('hideseek:updated', (hs) => this.callbacks.onHideSeekUpdated?.(hs));
    this.socket.on('election:updated', (el) => this.callbacks.onElectionUpdated?.(el));
    this.socket.on('drill:triggered', (d) => this.callbacks.onDrillTriggered?.(d));
    this.socket.on('rocket:launched', (d) => this.callbacks.onRocketLaunched?.(d));
    this.socket.on('disguise:detained', (d) => this.callbacks.onDisguiseDetained?.(d));
    this.socket.on('chat:message', (m) => this.callbacks.onChatMessage?.(m));
    this.socket.on('disconnect', () => { this.connected = false; });
  }

  emit(event, data) {
    if (this.socket && this.connected) this.socket.emit(event, data);
  }

  sendMove(state) { this.emit('player:move', state); }
  sendDoorToggle(id, open) { this.emit('door:toggle', { id, open }); }
  sendLightToggle(roomId, on) { this.emit('light:toggle', { roomId, on }); }
  sendSeatClaim(seatId) { this.emit('seat:claim', { seatId }); }
  sendSeatRelease(seatId) { this.emit('seat:release', { seatId }); }
  sendSmartboardCycle(slideIndex) { this.emit('smartboard:cycle', { slideIndex }); }
  sendAuditoriumUpdate(patch) { this.emit('auditorium:update', patch); }
  sendBasketballUpdate(ball) { this.emit('basketball:update', ball); }
  sendVolleyballUpdate(vb) { this.emit('volleyball:update', vb); }
  sendVolleyballTeam(act) { this.emit('volleyball:team', act); }
  sendBisleriOrder() { this.emit('bisleri:order'); }
  sendBusUpdate(b) { this.emit('bus:update', b); }
  sendBusSeat(role, slot) { this.emit('bus:seat', { role, slot }); }
  sendBusHorn() { this.emit('bus:horn'); }
  sendDjMode(on) { this.emit('auditorium:dj', { on }); }
  sendPaAnnounce(text) { this.emit('pa:announce', { text }); }
  sendFireworks(pos) { this.emit('fireworks:launch', pos); }
  sendWeather(mode) { this.emit('weather:set', { mode }); }
  sendGhostBanished() { this.emit('ghost:banished'); }
  sendArtDraw(stroke) { this.emit('art:draw', stroke); }
  sendAntiGrav(active) { this.emit('antigrav:set', { active }); }
  sendAlarm(active) { this.emit('alarm:set', { active }); }
  sendPolaroidPin(dataUrl) { this.emit('polaroid:pin', { dataUrl }); }
  sendBalloonThrow(b) { this.emit('balloon:throw', b); }
  sendHideSeekStart() { this.emit('hideseek:start'); }
  sendHideSeekTag(targetId) { this.emit('hideseek:tag', { targetId }); }
  sendElectionVote(candidateId) { this.emit('election:vote', { candidateId }); }
  sendDrillTrigger() { this.emit('drill:trigger'); }
  sendRocketLaunch() { this.emit('rocket:launch'); }
  sendDisguiseTag(targetId) { this.emit('disguise:tag', { targetId }); }
  sendChat(text) { this.emit('chat:send', { text }); }
}
