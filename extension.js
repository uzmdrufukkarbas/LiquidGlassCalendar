import GObject from 'gi://GObject';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

const DAYS_TR   = ['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
const DAYS_S    = ['Paz','Pzt','Sal','Çar','Per','Cum','Cmt'];
const MONTHS_TR = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
const MONTHS_S  = ['Oca','Şub','Mar','Nis','May','Haz','Tem','Ağu','Eyl','Eki','Kas','Ara'];

const GLASS       = 'background-color:rgba(255,255,255,0.18);border:1px solid rgba(255,255,255,0.45);border-radius:18px;box-shadow:0 4px 32px rgba(0,0,0,0.22);';
const GLASS_INNER = 'background-color:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.28);border-radius:13px;';

/* ── Takvim ── */
function buildCalendar(viewYear, viewMonth, todayDate, todayMonth, todayYear) {
    const COLS = 7;
    const CW   = 36; // hücre genişliği

    let outer = new St.BoxLayout({ vertical: true, style: 'spacing:3px;' });

    // Gün başlıkları
    let headRow = new St.BoxLayout({ style: 'spacing:0;' });
    ['Pt','Sa','Ça','Pe','Cu','Ct','Pz'].forEach(d => {
        headRow.add_child(new St.Label({
            text: d,
            style: `width:${CW}px; font-size:12px; color:rgba(255,255,255,0.5); text-align:center;`
        }));
    });
    outer.add_child(headRow);

    let firstDow     = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7; // Pzt=0
    let daysInMonth  = new Date(viewYear, viewMonth + 1, 0).getDate();
    let row          = new St.BoxLayout({ style: 'spacing:0;' });
    let col          = 0;

    const empty = () => new St.Widget({ style: `width:${CW}px; height:18px;` });

    for (let i = 0; i < firstDow; i++) { row.add_child(empty()); col++; }

    for (let d = 1; d <= daysInMonth; d++) {
        let isToday = d === todayDate && viewMonth === todayMonth && viewYear === todayYear;
        row.add_child(new St.Label({
            text: String(d),
            style: isToday
                ? `width:${CW}px; font-size:13px; font-weight:700; color:rgba(99,180,255,1); text-align:center;`
                : `width:${CW}px; font-size:13px; color:rgba(255,255,255,0.85); text-align:center;`
        }));
        col++;
        if (col === COLS) {
            outer.add_child(row);
            row = new St.BoxLayout({ style: 'spacing:0;' });
            col = 0;
        }
    }
    if (col > 0) {
        while (col < COLS) { row.add_child(empty()); col++; }
        outer.add_child(row);
    }
    return outer;
}

/* ── Medya Oynatıcı ── */
function buildMediaPlayer() {
    let wrap = new St.BoxLayout({
        vertical: true,
        style: GLASS_INNER + 'padding:12px 16px; margin-bottom:14px;'
    });

    let titleLbl = new St.Label({
        text: 'Oynatılmıyor',
        style: 'font-size:13px; font-weight:600; color:rgba(255,255,255,0.9); margin-bottom:2px;'
    });
    let artistLbl = new St.Label({
        text: '',
        style: 'font-size:11px; color:rgba(255,255,255,0.55); margin-bottom:10px;'
    });

    // Kontroller
    let controls = new St.BoxLayout({ style: 'spacing:0; margin-top:2px;' });

    function makeCtrlBtn(symbol, callback) {
        let btn = new St.Button({
            label: symbol,
            style: 'font-size:20px; color:rgba(255,255,255,0.85); background:transparent; border:none; padding:0 10px; min-width:0;'
        });
        btn.connect('clicked', callback);
        return btn;
    }

    // MPRIS D-Bus proxy
    let proxy = null;
    let proxySignal = null;

    function sendMpris(method) {
        if (!proxy) return;
        try {
            Gio.DBus.session.call(
                proxy.g_name, '/org/mpris/MediaPlayer2',
                'org.mpris.MediaPlayer2.Player', method,
                null, null, Gio.DBusCallFlags.NONE, -1, null, null
            );
        } catch(e) {}
    }

    let prevBtn = makeCtrlBtn('⏮', () => sendMpris('Previous'));
    let playBtn = makeCtrlBtn('▶', () => sendMpris('PlayPause'));
    let nextBtn = makeCtrlBtn('⏭', () => sendMpris('Next'));

    // Spacer
    let spacer = new St.Widget({ x_expand: true });

    controls.add_child(spacer);
    controls.add_child(prevBtn);
    controls.add_child(playBtn);
    controls.add_child(nextBtn);

    wrap.add_child(titleLbl);
    wrap.add_child(artistLbl);
    wrap.add_child(controls);

    // MPRIS proxy kur
    const MPRIS_XML = `
    <node>
      <interface name="org.mpris.MediaPlayer2.Player">
        <method name="PlayPause"/>
        <method name="Previous"/>
        <method name="Next"/>
        <property name="PlaybackStatus" type="s" access="read"/>
        <property name="Metadata" type="a{sv}" access="read"/>
      </interface>
    </node>`;

    const MprisPlayerProxy = Gio.DBusProxy.makeProxyWrapper(MPRIS_XML);

    function tryConnectMpris() {
        Gio.DBus.session.call(
            'org.freedesktop.DBus', '/org/freedesktop/DBus',
            'org.freedesktop.DBus', 'ListNames',
            null, new GLib.VariantType('(as)'), Gio.DBusCallFlags.NONE, -1, null,
            (conn, res) => {
                try {
                    let result = conn.call_finish(res);
                    let names  = result.deepUnpack()[0];
                    let mprisNames = names.filter(n => n.startsWith('org.mpris.MediaPlayer2.'));
                    if (mprisNames.length === 0) return;

                    let name = mprisNames[0];
                    proxy = new MprisPlayerProxy(Gio.DBus.session, name, '/org/mpris/MediaPlayer2');

                    proxySignal = proxy.connect('g-properties-changed', () => updateMedia());
                    updateMedia();
                } catch(e) {}
            }
        );
    }

    function updateMedia() {
        if (!proxy) return;
        try {
            let meta   = proxy.Metadata;
            let status = proxy.PlaybackStatus;

            if (meta) {
                let title  = meta['xesam:title']  ? meta['xesam:title'].unpack()  : 'Bilinmiyor';
                let artist = meta['xesam:artist'] ? meta['xesam:artist'].unpack() : '';
                if (Array.isArray(artist)) artist = artist[0] || '';
                titleLbl.set_text(title || 'Bilinmiyor');
                artistLbl.set_text(artist || '');
            }

            if (status === 'Playing') {
                playBtn.set_label('⏸');
            } else {
                playBtn.set_label('▶');
            }
        } catch(e) {}
    }

    tryConnectMpris();

    // D-Bus name owner değişince yeniden dene
    let nameWatcher = Gio.DBus.session.signal_subscribe(
        null, 'org.freedesktop.DBus', 'NameOwnerChanged', '/org/freedesktop/DBus', null,
        Gio.DBusSignalFlags.NONE,
        (_conn, _sender, _path, _iface, _signal, params) => {
            try {
                let [name,,newOwner] = params.deepUnpack();
                if (name.startsWith('org.mpris.MediaPlayer2.')) {
                    if (proxy && proxySignal) { proxy.disconnect(proxySignal); proxy = null; }
                    if (newOwner) GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => { tryConnectMpris(); return GLib.SOURCE_REMOVE; });
                    else { titleLbl.set_text('Oynatılmıyor'); artistLbl.set_text(''); playBtn.set_label('▶'); }
                }
            } catch(e) {}
        }
    );

    wrap._cleanup = () => {
        if (nameWatcher) Gio.DBus.session.signal_unsubscribe(nameWatcher);
        if (proxy && proxySignal) { try { proxy.disconnect(proxySignal); } catch(e) {} }
    };

    return wrap;
}

/* ── Ana Buton ── */
const LiquidClockButton = GObject.registerClass(
class LiquidClockButton extends PanelMenu.Button {

    _init() {
        super._init(0.0, 'Liquid Clock', false);

        // DND — ÖNCE
        this._dndSetting  = new Gio.Settings({ schema_id: 'org.gnome.desktop.notifications' });
        this._dndChangedId = this._dndSetting.connect('changed::show-banners', () => this._updateDND());

        this._viewYear  = new Date().getFullYear();
        this._viewMonth = new Date().getMonth();

        // Panel etiketi
        this._label = new St.Label({
            y_align: Clutter.ActorAlign.CENTER,
            style: 'font-size:13px; padding:0 8px; color:rgba(255,255,255,0.95);'
        });
        this.add_child(this._label);

        this._buildPopup();

        this._timerId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 1, () => {
            this._tick();
            return GLib.SOURCE_CONTINUE;
        });
        this._tick();
    }

    _buildPopup() {
        this.menu.box.set_style('padding:0; margin:0; background:transparent; border:none; box-shadow:none;');

        let card = new St.BoxLayout({
            vertical: true,
            style: GLASS + 'padding:22px 22px 18px 22px; min-width:340px; spacing:0;'
        });

        // Tarih + Saat
        this._popupDate = new St.Label({
            style: 'font-size:16px; color:rgba(255,255,255,0.75); margin-bottom:2px;'
        });
        this._popupTime = new St.Label({
            style: 'font-size:58px; font-weight:200; color:rgba(255,255,255,0.97); margin-bottom:16px;'
        });
        card.add_child(this._popupDate);
        card.add_child(this._popupTime);

        // Ayraç
        card.add_child(new St.Widget({
            style: 'height:1px; background-color:rgba(255,255,255,0.18); margin-bottom:16px;'
        }));

        // Takvim kartı
        let calCard = new St.BoxLayout({
            vertical: true,
            style: GLASS_INNER + 'padding:14px 16px; margin-bottom:14px;'
        });

        // Ay nav
        let navRow = new St.BoxLayout({ style: 'margin-bottom:8px;' });
        this._prevBtn = new St.Button({
            label: '‹',
            style: 'font-size:20px; color:rgba(255,255,255,0.8); background:transparent; border:none; padding:0 8px; min-width:0;'
        });
        this._prevBtn.connect('clicked', () => this._navMonth(-1));

        this._monthLabel = new St.Label({
            x_expand: true,
            style: 'font-size:14px; font-weight:600; color:rgba(255,255,255,0.92); text-align:center;'
        });

        this._nextBtn = new St.Button({
            label: '›',
            style: 'font-size:20px; color:rgba(255,255,255,0.8); background:transparent; border:none; padding:0 8px; min-width:0;'
        });
        this._nextBtn.connect('clicked', () => this._navMonth(1));

        navRow.add_child(this._prevBtn);
        navRow.add_child(this._monthLabel);
        navRow.add_child(this._nextBtn);
        calCard.add_child(navRow);

        this._calBox = new St.BoxLayout({ vertical: true, style: 'spacing:2px;' });
        calCard.add_child(this._calBox);
        card.add_child(calCard);

        // Medya Oynatıcı
        this._mediaWrap = buildMediaPlayer();
        card.add_child(this._mediaWrap);

        // DND kartı
        let dndCard = new St.BoxLayout({
            style: GLASS_INNER + 'padding:12px 16px;'
        });
        dndCard.add_child(new St.Label({
            text: '🌙',
            y_align: Clutter.ActorAlign.CENTER,
            style: 'font-size:20px; margin-right:12px;'
        }));
        let dndText = new St.BoxLayout({ vertical: true, x_expand: true });
        dndText.add_child(new St.Label({
            text: 'Rahatsız Etme',
            style: 'font-size:14px; font-weight:600; color:rgba(255,255,255,0.92);'
        }));
        this._dndSubLabel = new St.Label({
            style: 'font-size:12px; color:rgba(255,255,255,0.5);'
        });
        dndText.add_child(this._dndSubLabel);
        dndCard.add_child(dndText);

        // Toggle — track içinde sadece knob var, konumu margin-left ile ayarlıyoruz
        this._toggleTrack = new St.Button({
            y_align: Clutter.ActorAlign.CENTER,
            style: 'width:48px; height:28px; border-radius:14px; background-color:rgba(160,175,185,0.7); border:1px solid rgba(160,175,185,0.5); padding:0; min-width:0;'
        });
        this._toggleKnob = new St.Widget({
            style: 'width:22px; height:22px; border-radius:11px; background-color:rgba(230,235,240,0.95); margin-top:3px; margin-left:3px;'
        });
        this._toggleTrack.set_child(this._toggleKnob);
        this._toggleTrack.connect('clicked', () => this._toggleDND());
        dndCard.add_child(this._toggleTrack);
        card.add_child(dndCard);

        this.menu.box.add_child(card);

        let now = new Date();
        this._updateDND();
        this._refreshCalendar(now);
        this._updatePopupTime(now);
    }

    _navMonth(delta) {
        this._viewMonth += delta;
        if (this._viewMonth > 11) { this._viewMonth = 0;  this._viewYear++; }
        if (this._viewMonth < 0)  { this._viewMonth = 11; this._viewYear--; }
        this._refreshCalendar(new Date());
    }

    _refreshCalendar(now) {
        if (!this._calBox) return;
        this._calBox.destroy_all_children();
        this._monthLabel.set_text(`${MONTHS_TR[this._viewMonth]} ${this._viewYear}`);
        this._calBox.add_child(buildCalendar(
            this._viewYear, this._viewMonth,
            now.getDate(), now.getMonth(), now.getFullYear()
        ));
    }

    _tick() {
        let now = new Date();
        let h = String(now.getHours()).padStart(2,'0');
        let m = String(now.getMinutes()).padStart(2,'0');
        this._label.set_text(`${now.getDate()} ${MONTHS_S[now.getMonth()]} ${DAYS_S[now.getDay()]}   ${h}:${m}`);
        this._updatePopupTime(now);
        if (h === '00' && m === '00') {
            this._viewYear  = now.getFullYear();
            this._viewMonth = now.getMonth();
            this._refreshCalendar(now);
        }
    }

    _updatePopupTime(now) {
        if (!this._popupDate || !this._popupTime) return;
        let h = String(now.getHours()).padStart(2,'0');
        let m = String(now.getMinutes()).padStart(2,'0');
        this._popupDate.set_text(`${now.getDate()} ${MONTHS_TR[now.getMonth()]} ${DAYS_TR[now.getDay()]}`);
        this._popupTime.set_text(`${h}:${m}`);
    }

    _toggleDND() {
        let current = this._dndSetting.get_boolean('show-banners');
        this._dndSetting.set_boolean('show-banners', !current);
    }

    _updateDND() {
        if (!this._toggleTrack || !this._dndSetting || !this._toggleKnob) return;
        let dndOn = !this._dndSetting.get_boolean('show-banners');
        if (dndOn) {
            this._dndSubLabel && this._dndSubLabel.set_text('Açık');
            this._toggleTrack.set_style('width:48px; height:28px; border-radius:14px; background-color:rgba(99,180,255,0.9); border:1px solid rgba(99,180,255,0.6); padding:0; min-width:0;');
            this._toggleKnob.set_style('width:22px; height:22px; border-radius:11px; background-color:white; margin-top:3px; margin-left:23px;');
        } else {
            this._dndSubLabel && this._dndSubLabel.set_text('Kapalı');
            this._toggleTrack.set_style('width:48px; height:28px; border-radius:14px; background-color:rgba(160,175,185,0.7); border:1px solid rgba(160,175,185,0.5); padding:0; min-width:0;');
            this._toggleKnob.set_style('width:22px; height:22px; border-radius:11px; background-color:rgba(230,235,240,0.95); margin-top:3px; margin-left:3px;');
        }
    }

    _onDestroy() {
        if (this._timerId)    { GLib.source_remove(this._timerId); this._timerId = null; }
        if (this._dndChangedId && this._dndSetting) this._dndSetting.disconnect(this._dndChangedId);
        if (this._mediaWrap && this._mediaWrap._cleanup) this._mediaWrap._cleanup();
        super._onDestroy();
    }
});

export default class LiquidClockExtension extends Extension {
    enable() {
        // 1. GNOME'un kendi saatini/takviminini gizle
        this._origClock = Main.panel.statusArea['dateMenu'];
        if (this._origClock) this._origClock.hide();

        // 2. Butonu ekle
        this._btn = new LiquidClockButton();
        Main.panel.addToStatusArea('liquid-clock', this._btn, 0, 'right');

        // 3. _rightBox'ta fiziksel olarak index 0'a taşı = görsel olarak EN SAĞ
        let rightBox = Main.panel._rightBox;
        let child    = this._btn.container;
        if (child && rightBox.contains(child)) {
            rightBox.remove_child(child);
            rightBox.insert_child_at_index(child, 999);
        }
    }

    disable() {
        // GNOME saatini geri göster
        if (this._origClock) { this._origClock.show(); this._origClock = null; }
        if (this._btn)       { this._btn.destroy(); this._btn = null; }
    }
}
