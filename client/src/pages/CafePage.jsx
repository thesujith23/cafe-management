import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BellRing, CalendarDays, ChefHat, Coffee, Compass, Eye, Flame, HelpCircle, Moon, ShoppingBag, Sun, Trees, Utensils, Waves, X } from 'lucide-react';
import { tableApi, orderApi } from '../api/apiServices';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { sounds } from '../utils/sound';
import Modal from '../components/common/Modal';
import CafeNotice from '../components/cafe/CafeNotice';
import CafeScene from '../components/cafe/CafeScene';
import CafeTour from '../components/cafe/CafeTour';
import TOUR_STOPS from '../config/cafeTourStops';
import '../styles/cafe-world.css';

const FALLBACK_TABLES = Array.from({ length: 6 }, (_, index) => ({
  _id: `demo-${index + 1}`,
  tableId: `TBL-00${index + 1}`,
  displayName: `Table ${index + 1}`,
  capacity: 4,
  status: 'available',
  currentQrToken: { token: `demo-token-TBL-00${index + 1}` },
}));

const getList = (response) => Array.isArray(response?.data)
  ? response.data
  : (response?.data?.tables || response?.tables || []);

const getOrderGroups = (response) => {
  const data = response?.data || {};
  return {
    queued: data.queued || data.active?.filter((order) => ['new', 'confirmed', 'accepted'].includes(order.preparationStatus)) || [],
    preparing: data.preparing || data.active?.filter((order) => order.preparationStatus === 'preparing') || [],
    ready: data.ready || data.active?.filter((order) => order.preparationStatus === 'ready') || [],
  };
};

const getPreparationTime = (order) => {
  const items = (order.items || []).map((item) => item.name || item.menuItem?.name || '').join(' ').toLowerCase();
  if (/coffee|tea|latte|espresso|juice|shake|smoothie/.test(items)) return 8000;
  if (/toast|sandwich|wrap|panini|burger|fries/.test(items)) return 12000;
  if (/pizza|pasta|biryani|curry|meal|thali|rice/.test(items)) return 17000;
  return Math.min(18000, 11000 + Math.max(0, (order.items || []).length - 1) * 1800);
};

const getPreparationTimeRemaining = (order) => {
  const startedAt = Date.parse(order.preparingAt) || Date.now();
  return Math.max(250, getPreparationTime(order) - (Date.now() - startedAt));
};

const getPreparationAction = (order) => {
  const items = (order.items || []).map((item) => item.name || item.menuItem?.name || '').join(' ').toLowerCase();
  if (/coffee|tea|latte|espresso|juice|shake|smoothie/.test(items)) return 'Brewing and pouring';
  if (/toast|sandwich|wrap|panini|burger|fries/.test(items)) return 'Grilling and assembling';
  if (/pizza|pasta|biryani|curry|meal|thali|rice/.test(items)) return 'Cooking and plating';
  return 'Preparing fresh ingredients';
};

const getFoodSheetPosition = (item) => {
  const name = `${item?.name || ''} ${item?.category?.name || ''}`.toLowerCase();
  if (/dessert|brownie|cake|sweet|ice cream|jamun|rasmalai/.test(name)) return '100% 100%';
  if (/drink|beverage|coffee|tea|lassi|juice|soda|shake/.test(name)) return '0% 100%';
  if (/breakfast|dosa|idli|poha|snack|samosa|fries|roll|pakora/.test(name)) return '100% 0%';
  return '0% 0%';
};

const getKitchenVisualType = (item) => {
  const name = `${item?.name || ''} ${item?.category?.name || ''}`.toLowerCase();
  if (/coffee|tea|latte|espresso|juice|lassi|shake|smoothie|beverage/.test(name)) return 'beverage';
  if (/cake|brownie|cookie|dessert|pastry|bake|sweet/.test(name)) return 'oven';
  if (/toast|sandwich|wrap|panini|burger|fries|grill|dosa/.test(name)) return 'grill';
  return 'pan';
};

const getOrderKey = (order) => String(order?._id || order?.orderNumber || order?.displayOrderId || '');

const SCENE_SHOWCASES = {
  table: { title: 'A seat at the table', caption: 'See who is sitting at this table right now.', icon: Utensils },
  kitchen: { title: 'In the kitchen', caption: 'Chefs stir, plate, and prepare the next dish.', icon: ChefHat },
  counter: { title: 'At the counter', caption: 'The barista takes an order and gets it ready.', icon: Coffee },
  trees: { title: 'Under the trees', caption: 'Garden birds circle the canopy and settle nearby.', icon: Trees },
  pond: { title: 'The garden pond', caption: 'Little fish glide through the water beneath the lilies.', icon: Waves },
};

const CafePage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { socket } = useSocket();
  const { user } = useAuth();
  // The café room is public. Only a signed-in staff member may move a real ticket;
  // a visitor gets a local preview of the same animation.
  const canWorkOrdersRef = useRef(false);
  canWorkOrdersRef.current = ['owner', 'counter', 'kitchen'].includes(user?.role);
  const [helpOpen, setHelpOpen] = useState(false);
  // There is one arrival card, and it is the guide: it opens on every visit, so the
  // room never has to explain itself twice from the same corner of the screen.
  // Day is the room's default; the choice is remembered per browser so someone who
  // prefers the evening room is not sent back into morning light on every visit.
  const [ambientMode, setAmbientMode] = useState(() => {
    try {
      return window.localStorage.getItem('cafe-ambient') === 'night' ? 'night' : 'day';
    } catch {
      return 'day';
    }
  });
  const toggleAmbient = useCallback(() => {
    setAmbientMode((current) => {
      const next = current === 'night' ? 'day' : 'night';
      try {
        window.localStorage.setItem('cafe-ambient', next);
      } catch {
        // Private mode: the room still switches, it just will not be remembered.
      }
      return next;
    });
  }, []);
  const [tables, setTables] = useState(FALLBACK_TABLES);
  const [orders, setOrders] = useState({ queued: [], preparing: [], ready: [] });
  const [hasLoadedOrders, setHasLoadedOrders] = useState(false);
  const [stationPopup, setStationPopup] = useState(null);
  const [selectedTableForAction, setSelectedTableForAction] = useState(null);
  const [sceneFocus, setSceneFocus] = useState(null);
  const [sceneFocusStage, setSceneFocusStage] = useState('');
  const [orderFilter, setOrderFilter] = useState('all');
  const [reservedTable, setReservedTable] = useState(null);
  const [menuToken, setMenuToken] = useState(null);
  const [openingTableMenu, setOpeningTableMenu] = useState(false);
  const [tableMenuError, setTableMenuError] = useState('');
  const [updatingOrder, setUpdatingOrder] = useState(null);
  const [orderActionError, setOrderActionError] = useState('');
  const [now, setNow] = useState(0);
  const completedOrderIds = useRef(new Set());
  const readyTimers = useRef(new Map());
  const pendingOrderIds = useRef(new Set());
  const kitchenCameraFallback = useRef(null);
  const promotingOrders = useRef(new Set());
  const latestStatuses = useRef(new Map());
  const [pendingOrders, setPendingOrders] = useState([]);
  const [incomingOrder, setIncomingOrder] = useState(null);
  const [kitchenFocusOrder, setKitchenFocusOrder] = useState(null);
  const [kitchenCameraMode, setKitchenCameraMode] = useState('');
  const previousQueuedIds = useRef(null);
  const incomingOrderTimer = useRef(null);
  const sceneFocusTimer = useRef(null);
  const arrivalDoneRef = useRef(false);
  // The guide: null means nobody is being shown around, a number is the stop on screen.
  const [tourStep, setTourStep] = useState(null);
  // Room panels: opening one moves focus in, Escape closes it and hands focus back.
  const tableChoiceRef = useRef(null);
  const stationPopupRef = useRef(null);
  // If the renderer never mounts, say so instead of leaving an empty room.
  const [sceneReady, setSceneReady] = useState(true);
  // Set the moment anyone touches the room, so the offer never interrupts.
  const tourTouchedRef = useRef(false);
  // Captured once: the arrival effect clears the router state a couple of seconds in,
  // and the guide should not be scheduled a second time when that happens.
  const arrivedFromLandingRef = useRef(Boolean(location.state?.fromLandingRide));

  useEffect(() => {
    if (!location.state?.fromLandingRide) return undefined;
    if (arrivalDoneRef.current) return undefined;
    arrivalDoneRef.current = true;

    // One frame of class work, not a permanent animation-frame loop.
    const frame = window.requestAnimationFrame(() => document.body.classList.add('cafe-airlock-ready'));
    const clearArrivalState = window.setTimeout(
      () => navigate('/cafe', { replace: true, state: null }),
      2200,
    );

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(clearArrivalState);
      document.body.classList.remove('cafe-airlock-ready');
    };
  }, [location.state, navigate]);

  // The walkthrough is part of arriving: it opens on every visit, a moment after the
  // room's opening glide, unless the visitor has already taken the wheel by clicking a
  // table, the counter or the kitchen.
  useEffect(() => {
    const delay = arrivedFromLandingRef.current ? 2400 : 1400;
    const timer = window.setTimeout(() => {
      if (tourTouchedRef.current) return;
      setTourStep(0);
    }, delay);
    return () => window.clearTimeout(timer);
  }, []);

  const closeTourAndFocusRoom = useCallback(() => {
    setTourStep(null);
    // A timer, not a frame: the card's button unmounts with the card, and a background
    // tab throttles requestAnimationFrame to nothing.
    window.setTimeout(() => {
      document.querySelector('.cafe-three-canvas')?.focus({ preventScroll: true });
    }, 90);
  }, []);

  // Escape closes whichever room panel is open and returns focus to the canvas, the
  // same way Escape closes the guide. Clicking the backdrop already does the rest.
  useEffect(() => {
    if (!selectedTableForAction && !stationPopup) return undefined;
    const panel = selectedTableForAction ? tableChoiceRef.current : stationPopupRef.current;
    panel?.focus({ preventScroll: true });
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (selectedTableForAction) setSelectedTableForAction(null);
      else setStationPopup(null);
      window.setTimeout(() => {
        document.querySelector('.cafe-three-canvas')?.focus({ preventScroll: true });
      }, 90);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedTableForAction, stationPopup]);

  // A failed renderer is a blank page otherwise: after the first beat, check that the
  // canvas actually mounted and offer the two things a guest can still do.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!document.querySelector('.cafe-three-canvas')) setSceneReady(false);
    }, 1600);
    return () => window.clearTimeout(timer);
  }, []);

  const startTour = useCallback(() => {
    window.clearTimeout(sceneFocusTimer.current);
    setStationPopup(null);
    setSelectedTableForAction(null);
    setSceneFocus(null);
    setSceneFocusStage('');
    setTourStep(0);
  }, []);

  const endTour = closeTourAndFocusRoom;

  const nextTourStop = useCallback(() => {
    setTourStep((step) => (step === null ? null : Math.min(TOUR_STOPS.length - 1, step + 1)));
  }, []);

  const backTourStop = useCallback(() => {
    setTourStep((step) => (step === null ? null : Math.max(0, step - 1)));
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      const response = await orderApi.getDisplayOrders();
      if (response?.success) {
        const groupedOrders = getOrderGroups(response);
        latestStatuses.current = new Map(
          [...groupedOrders.queued, ...groupedOrders.preparing, ...groupedOrders.ready]
            .map((order) => [getOrderKey(order), order.preparationStatus]),
        );
        setOrders(groupedOrders);
        setHasLoadedOrders(true);
        setKitchenFocusOrder((current) => {
          if (!current) return current;
          const liveOrder = [...groupedOrders.queued, ...groupedOrders.preparing, ...groupedOrders.ready]
            .find((order) => getOrderKey(order) === getOrderKey(current));
          if (!liveOrder) return current;
          const rank = { new: 0, confirmed: 1, accepted: 2, preparing: 3, ready: 4 };
          return (rank[liveOrder.preparationStatus] ?? 0) > (rank[current.preparationStatus] ?? 0) ? liveOrder : current;
        });
      }
    } catch {
      // The room remains interactive while live order services are offline.
    }
  }, []);

  useEffect(() => {
    let active = true;
    const initialOrderLoad = window.setTimeout(() => { if (active) loadOrders(); }, 0);
    tableApi.getTables().then((response) => {
      if (!active) return;
      const list = getList(response);
      if (list.length) setTables([...FALLBACK_TABLES.map((fallback) => ({
        ...fallback,
        ...(list.find((table) => table.tableId === fallback.tableId) || {}),
      }))]);
    }).catch(() => {});
    return () => {
      active = false;
      window.clearTimeout(initialOrderLoad);
    };
  }, [loadOrders]);

  useEffect(() => {
    if (!hasLoadedOrders) return;
    const currentIds = new Set(orders.queued.map(getOrderKey));
    if (previousQueuedIds.current === null) {
      previousQueuedIds.current = currentIds;
      return;
    }
    const newOrder = orders.queued.find((order) => !previousQueuedIds.current.has(getOrderKey(order)));
    previousQueuedIds.current = currentIds;
    if (!newOrder) return;

    setIncomingOrder(newOrder);
    sounds.playNewOrder();
    window.clearTimeout(incomingOrderTimer.current);
    incomingOrderTimer.current = window.setTimeout(() => setIncomingOrder(null), 9000);
  }, [hasLoadedOrders, orders.queued]);

  useEffect(() => () => window.clearTimeout(incomingOrderTimer.current), []);

  useEffect(() => () => window.clearTimeout(sceneFocusTimer.current), []);

  useEffect(() => {
    if (!socket) return undefined;
    const refresh = () => { window.setTimeout(loadOrders, 250); };
    const updateTable = (changed) => setTables((current) => current.map((table) =>
      table._id === changed._id || table.tableId === changed.tableId ? { ...table, ...changed } : table));
    socket.emit('join:display');
    socket.on('table:statusUpdate', updateTable);
    socket.on('order:new', refresh);
    socket.on('order:statusUpdate', refresh);
    socket.on('order:status:changed', refresh);
    const timer = window.setInterval(loadOrders, 15000);
    return () => {
      window.clearInterval(timer);
      socket.off('table:statusUpdate', updateTable);
      socket.off('order:new', refresh);
      socket.off('order:statusUpdate', refresh);
      socket.off('order:status:changed', refresh);
    };
  }, [socket, loadOrders]);

  useEffect(() => () => {
    readyTimers.current.forEach(window.clearTimeout);
    readyTimers.current.clear();
    window.clearTimeout(kitchenCameraFallback.current);
    kitchenCameraFallback.current = null;
  }, []);

  useEffect(() => {
    if (!orders.preparing.length) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [orders.preparing.length]);

  const openTable = async (tableId) => {
    setSelectedTableForAction(null);
    const table = tables.find((item) => item.tableId === tableId);
    if (table?.status === 'reserved') {
      setReservedTable(table);
      setStationPopup('reservation');
      return;
    }
    setStationPopup('menu');
    setMenuToken(null);
    setTableMenuError('');
    setOpeningTableMenu(true);
    try {
      const response = await tableApi.createVirtualToken(tableId);
      if (!response?.success || !response.data?.token) {
        throw new Error(response?.message || 'Could not open this table menu.');
      }
      setMenuToken(response.data.token);
    } catch (error) {
      setTableMenuError(error.response?.data?.message || error.message || 'Could not open this table menu.');
    } finally {
      setOpeningTableMenu(false);
    }
  };

  // The tour ends in "Order as a guest", and that must work whatever the floor looks
  // like. A free table wins; otherwise the seated table with the fewest tickets takes
  // the order; a table held for a later booking is never offered.
  const pickGuestTable = useCallback(() => {
    const usable = tables.filter((table) => table.isActive !== false && table.status !== 'reserved' && table.status !== 'maintenance');
    const free = usable.find((table) => table.status === 'available');
    if (free) return free.tableId;
    const seated = [...usable].sort((a, b) => (a.activeOrders?.length || 0) - (b.activeOrders?.length || 0));
    return seated[0]?.tableId || null;
  }, [tables]);

  const beginSceneShowcase = useCallback((place, tableId = null, point = null) => {
    // A click is the visitor taking the wheel: the guide steps aside first.
    tourTouchedRef.current = true;
    setTourStep(null);
    window.clearTimeout(sceneFocusTimer.current);
    setStationPopup(null);
    setSelectedTableForAction(null);
    setSceneFocusStage('travelling');
    setSceneFocus({
      id: `${place}:${tableId || Date.now()}`,
      place,
      tableId,
      x: point?.x,
      z: point?.z,
    });
  }, []);

  const handleSceneFocusStage = useCallback((stage, focusId) => {
    if (!sceneFocus || sceneFocus.id !== focusId) return;
    setSceneFocusStage(stage);
    if (stage === 'focused') {
      window.clearTimeout(sceneFocusTimer.current);
      sceneFocusTimer.current = window.setTimeout(() => {
        setSceneFocus(null);
        setSceneFocusStage('returning');
      }, sceneFocus.place === 'table' ? 8000 : 5000);
    }
  }, [sceneFocus]);

  const closeSceneShowcase = useCallback(() => {
    window.clearTimeout(sceneFocusTimer.current);
    setSceneFocus(null);
    setSceneFocusStage('returning');
  }, []);

  const handleSceneTableClick = useCallback((tableId) => {
    tourTouchedRef.current = true;
    setTourStep(null);
    window.clearTimeout(sceneFocusTimer.current);
    setSceneFocus(null);
    setSceneFocusStage('returning');
    // Only one panel at a time: the table card replaces whatever window was open.
    setStationPopup(null);
    setSelectedTableForAction(tableId);
  }, []);

  const openStationPopup = useCallback((station) => {
    tourTouchedRef.current = true;
    setTourStep(null);
    window.clearTimeout(sceneFocusTimer.current);
    setSceneFocus(null);
    setSceneFocusStage('returning');
    setSelectedTableForAction(null);
    setStationPopup(station);
  }, []);

  const setOrderPending = useCallback((orderId, pending) => {
    if (pending) pendingOrderIds.current.add(orderId);
    else pendingOrderIds.current.delete(orderId);
    setPendingOrders((current) => pending
      ? (current.includes(orderId) ? current : [...current, orderId])
      : current.filter((id) => id !== orderId));
  }, []);

  const updateOrder = useCallback(async (orderId, status) => {
    if (!canWorkOrdersRef.current) {
      latestStatuses.current.set(orderId, status);
      setOrders((current) => {
        const all = [...current.queued, ...current.preparing, ...current.ready];
        const found = all.find((order) => getOrderKey(order) === orderId);
        if (!found) return current;
        const moved = { ...found, preparationStatus: status === 'served' ? 'completed' : status };
        const strip = (list) => list.filter((order) => getOrderKey(order) !== orderId);
        const next = { queued: strip(current.queued), preparing: strip(current.preparing), ready: strip(current.ready) };
        if (['new', 'confirmed', 'accepted'].includes(status)) next.queued = [...next.queued, moved];
        else if (status === 'preparing') next.preparing = [...next.preparing, moved];
        else if (status === 'ready') next.ready = [...next.ready, moved];
        return next;
      });
      await new Promise((resolve) => window.setTimeout(resolve, 450));
      return;
    }
    const response = await orderApi.updateOrderStatus(orderId, status);
    if (!response?.success) throw new Error(response?.message || 'The order status could not be updated.');
    await loadOrders();
  }, [loadOrders]);

  // The kitchen promotion must not depend on a rendered camera animation: if the
  // scene is throttled or the tab is hidden the arrival callback never fires, so the
  // ticket would sit at 'accepted' forever.
  const promoteToPreparing = useCallback((orderId) => {
    if (!orderId || promotingOrders.current.has(orderId)) return;
    const knownStatus = latestStatuses.current.get(orderId);
    if (['preparing', 'ready', 'completed', 'served', 'cancelled'].includes(knownStatus)) {
      window.clearTimeout(kitchenCameraFallback.current);
      kitchenCameraFallback.current = null;
      setOrderPending(orderId, false);
      return;
    }
    promotingOrders.current.add(orderId);
    window.clearTimeout(kitchenCameraFallback.current);
    kitchenCameraFallback.current = null;
    setOrderPending(orderId, true);
    updateOrder(orderId, 'preparing').then(() => {
      setOrderPending(orderId, false);
    }).catch((error) => {
      setOrderActionError(error.message || 'The kitchen could not start this order.');
      setOrderPending(orderId, false);
      setKitchenFocusOrder(null);
      setKitchenCameraMode('');
    }).finally(() => {
      promotingOrders.current.delete(orderId);
    });
  }, [setOrderPending, updateOrder]);

  const scheduleKitchenArrivalFallback = useCallback((orderId) => {
    window.clearTimeout(kitchenCameraFallback.current);
    kitchenCameraFallback.current = window.setTimeout(() => {
      kitchenCameraFallback.current = null;
      setKitchenCameraMode((mode) => (mode.startsWith('travelling-') ? 'kitchen' : mode));
      promoteToPreparing(orderId);
    }, 7000);
  }, [promoteToPreparing]);

  const handleKitchenCameraStage = useCallback((stage, orderId) => {
    if (!kitchenFocusOrder || getOrderKey(kitchenFocusOrder) !== orderId) return;
    setKitchenCameraMode(stage);
    if (stage !== 'kitchen' || kitchenFocusOrder.preparationStatus === 'preparing' || kitchenFocusOrder.preparationStatus === 'ready') return;

    promoteToPreparing(orderId);
  }, [kitchenFocusOrder, promoteToPreparing]);

  const scheduleReady = useCallback((order) => {
    const orderId = order?._id;
    if (!orderId || readyTimers.current.has(orderId)) return;
    const timer = window.setTimeout(async () => {
      readyTimers.current.delete(orderId);
      try {
        await updateOrder(orderId, 'ready');
        sounds.playOrderReady();
        setOrderPending(orderId, false);
      } catch (error) {
        setOrderActionError(error.message || 'The completed meal could not be marked ready.');
        setOrderPending(orderId, false);
      }
    }, getPreparationTimeRemaining(order));
    readyTimers.current.set(orderId, timer);
  }, [setOrderPending, updateOrder]);

  // The counter reads the table and the dishes, then releases the ticket to the kitchen.
  const confirmToKitchen = useCallback(async (order) => {
    const orderId = order?._id;
    if (!orderId || pendingOrderIds.current.has(orderId)) return;
    setOrderPending(orderId, true);
    setOrderActionError('');
    setUpdatingOrder(orderId);
    try {
      await updateOrder(orderId, 'confirmed');
    } catch (error) {
      setOrderActionError(error.message || 'This ticket could not be sent to the kitchen.');
    } finally {
      setUpdatingOrder(null);
      setOrderPending(orderId, false);
    }
  }, [setOrderPending, updateOrder]);

  const startPreparation = async (order) => {
    const orderId = order?._id;
    if (!orderId || pendingOrderIds.current.has(orderId)) return;
    setOrderPending(orderId, true);
    setOrderActionError('');
    setUpdatingOrder(orderId);
    setKitchenFocusOrder({ ...order, preparationStatus: 'accepted' });
    setKitchenCameraMode('travelling-to-kitchen');
    setStationPopup(null);
    let workflowScheduled = false;
    try {
      if (order.preparationStatus === 'confirmed') {
        await updateOrder(orderId, 'accepted');
        workflowScheduled = true;
      } else if (order.preparationStatus === 'accepted') {
        workflowScheduled = true;
      }
    } catch (error) {
      setKitchenFocusOrder(null);
      setKitchenCameraMode('');
      setOrderActionError(error.message || 'The order could not be started.');
    } finally {
      setUpdatingOrder(null);
      if (!workflowScheduled) setOrderPending(orderId, false);
      else scheduleKitchenArrivalFallback(orderId);
    }
  };

  useEffect(() => {
    orders.preparing.forEach(scheduleReady);
  }, [orders.preparing, scheduleReady]);

  const completeGuestOrder = useCallback(async (order) => {
    if (!order?._id || completedOrderIds.current.has(order._id)) return;
    completedOrderIds.current.add(order._id);
    try {
      await updateOrder(order._id, 'served');
    } catch (error) {
      completedOrderIds.current.delete(order._id);
      throw error;
    }
  }, [updateOrder]);

  const visibleOrders = [...orders.queued, ...orders.preparing, ...orders.ready];
  const filteredOrders = orderFilter === 'all'
    ? visibleOrders
    : visibleOrders.filter((order) => orderFilter === 'confirmed'
      ? ['confirmed', 'accepted'].includes(order.preparationStatus)
      : order.preparationStatus === orderFilter);
  const orderCounts = {
    all: visibleOrders.length,
    new: visibleOrders.filter((order) => order.preparationStatus === 'new').length,
    confirmed: visibleOrders.filter((order) => ['confirmed', 'accepted'].includes(order.preparationStatus)).length,
    preparing: orders.preparing.length,
    ready: orders.ready.length,
  };
  const orderName = (order) => order.orderNumber || order.displayOrderId || `Order ${String(order._id || '').slice(-5)}`;
  const orderTableLabel = (order) => order.table?.displayName || order.table?.tableId || order.tableId || '';
  const orderItems = (order) => (order.items || []).map((item) => `${item.quantity || 1}× ${item.name || item.menuItem?.name || 'Cafe item'}`).join(', ');
  const orderStageLabel = (order) => ({
    new: 'Awaiting counter',
    confirmed: 'Sent to kitchen',
    accepted: 'Accepted by kitchen',
    preparing: 'Cooking',
    ready: 'Ready',
  }[order.preparationStatus] || 'New');
  const focusedOrderId = getOrderKey(kitchenFocusOrder);
  const kitchenViewOrder = kitchenFocusOrder
    ? visibleOrders.find((order) => getOrderKey(order) === focusedOrderId) || kitchenFocusOrder
    : null;
  const kitchenViewPhase = kitchenViewOrder?.preparationStatus === 'ready'
    ? 'ready'
    : kitchenViewOrder?.preparationStatus === 'preparing' ? 'cooking' : 'accepted';
  const mainKitchenItem = kitchenViewOrder?.items?.[0] || {};
  const kitchenVisualType = getKitchenVisualType(mainKitchenItem);
  const kitchenFoodImage = mainKitchenItem.image || mainKitchenItem.menuItem?.image;
  const kitchenProgress = kitchenViewPhase === 'cooking'
    ? Math.min(100, Math.max(3, ((now - (Date.parse(kitchenViewOrder?.preparingAt) || now)) / getPreparationTime(kitchenViewOrder)) * 100))
    : kitchenViewPhase === 'ready' ? 100 : 5;
  const selectedTable = tables.find((table) => table.tableId === selectedTableForAction);
  const selectedTableName = selectedTable?.displayName || selectedTable?.tableId || 'Your table';
  const selectedTableIsReserved = Boolean(selectedTable && selectedTable.status === 'reserved');
  const focusedTable = tables.find((table) => table.tableId === sceneFocus?.tableId);
  const sceneShowcase = sceneFocus ? SCENE_SHOWCASES[sceneFocus.place] : null;
  const SceneShowcaseIcon = sceneShowcase?.icon || Eye;
  // The room only ever shows real guests, so the copy has to follow the live table
  // status instead of promising a meal at a table nobody is sitting at.
  const tableShowcaseCaption = !focusedTable
    ? SCENE_SHOWCASES.table.caption
    : focusedTable.status === 'occupied'
      ? 'Guests are seated here and eating right now.'
      : focusedTable.status === 'reserved'
        ? 'Reserved for a later visit — nobody is seated yet.'
        : 'This table is free right now — nobody is seated.';
  const tableShowcaseButton = selectedTable?.status === 'occupied'
    ? { title: 'Watch animation', detail: 'Guests are sitting and eating' }
    : selectedTable?.status === 'reserved'
      ? { title: 'Look at this table', detail: 'Held for a booking · nobody seated' }
      : { title: 'Look at this table', detail: 'Free right now · nobody seated' };

  // The stop on screen, resolved into something the scene can fly to. The step number
  // is part of the view so stepping between two room stops still re-frames the room.
  const tourView = tourStep !== null && TOUR_STOPS[tourStep]
    ? { ...TOUR_STOPS[tourStep].view, step: tourStep }
    : null;

  return (
    <main className={'cafe-world-page cafe-world-3d' + (location.state?.fromLandingRide ? ' is-riding-in' : '') + (ambientMode === 'night' ? ' is-night' : '') + (tourStep !== null ? ' is-touring' : '')}>
      {!sceneReady && (
        <div className="cafe-world-fallback" role="status">
          <strong>The 3D room cannot open in this browser.</strong>
          <span>Everything else still works: order from the card on your table, or book a table from the home page.</span>
          <div>
            <Link to="/">Book a table</Link>
            <button type="button" onClick={() => setHelpOpen(true)}>How it works</button>
          </div>
        </div>
      )}
      <CafeScene tables={tables} orders={orders} onSelectTable={handleSceneTableClick} onSelectStation={openStationPopup} onSelectSceneFeature={beginSceneShowcase} onSceneFocusStage={handleSceneFocusStage} sceneFocus={sceneFocus} onGuestCompleted={completeGuestOrder} kitchenFocusOrder={kitchenViewOrder} onKitchenCameraStage={handleKitchenCameraStage} ambientMode={ambientMode} tourView={tourView} />
      {location.state?.fromLandingRide && <div className="cafe-airlock-fabric" aria-hidden="true" />}
      {/* The room fades up through a cool haze; arriving from the landing ride already
          has its own airlock reveal, so the two never stack. */}
      {!location.state?.fromLandingRide && <div className="cafe-opening-mist" aria-hidden="true" />}
      {/* Visible shortcuts: the scene is discoverable by clicking, but nobody should have to guess
          how to get out of it or where the staff side lives. */}
      <div className="cafe-quick-actions" role="group" aria-label="Café room shortcuts">
        <Link className="cafe-quick-link" to="/" aria-label="Home">
          <ArrowLeft size={15} />
          <span>Home</span>
        </Link>
        <button type="button" onClick={startTour} aria-label="Open the guided walkthrough">
          <Compass size={15} />
          <span>Guided tour</span>
        </button>
        <button type="button" onClick={() => openStationPopup('kitchen')} aria-label={`Kitchen queue${visibleOrders.length ? `, ${visibleOrders.length} orders` : ''}`}>
          <ShoppingBag size={15} />
          <span>Kitchen queue</span>
          {visibleOrders.length > 0 && <b>{visibleOrders.length}</b>}
        </button>
        <button type="button" onClick={() => setHelpOpen(true)} aria-label="How it works">
          <HelpCircle size={15} />
          <span>How it works</span>
        </button>
        <button
          type="button"
          className={ambientMode === 'night' ? 'is-night' : ''}
          aria-pressed={ambientMode === 'night'}
          aria-label="Switch between morning and evening light"
          onClick={toggleAmbient}
        >
          {ambientMode === 'night' ? <Sun size={15} /> : <Moon size={15} />}
          <span>{ambientMode === 'night' ? 'Morning light' : 'Evening light'}</span>
        </button>
        <span className="cafe-quick-hint" title="Staff shortcut: keys 1–6 pick a table">
          Tap a table to see it
        </span>
      </div>
      {/* The colours only mean something with a key beside them. */}
      <div className="cafe-floor-legend" aria-label="Table status colours">
        <span><i data-state="available" aria-hidden="true" />Free</span>
        <span><i data-state="occupied" aria-hidden="true" />Seated</span>
        <span><i data-state="reserved" aria-hidden="true" />Held</span>
      </div>
      {tourStep !== null && (
        <CafeTour
          step={tourStep}
          onNext={nextTourStop}
          onBack={backTourStop}
          onClose={endTour}
          onOrder={() => {
            endTour();
            const guestTableId = pickGuestTable();
            if (guestTableId) {
              openTable(guestTableId);
            } else {
              setStationPopup('menu');
              setMenuToken(null);
              setTableMenuError('Every table is held for a booking right now. Free a table from the staff console and the menu will open.');
            }
          }}
        />
      )}
      <Modal isOpen={helpOpen} onClose={() => setHelpOpen(false)} title="How this café room works" maxWidth="max-w-md">
        <ul className="cafe-help-list">
          <li><strong>This is the real room.</strong><span>A to-scale model of the café: the same six tables in two rows of three, the same counter, pass and kitchen, updated live.</span></li>
          <li><strong>Seat a guest or take an order.</strong><span>Click any table — or press keys 1–6 — then choose “Watch animation” or “Order food”.</span></li>
          <li><strong>Look around.</strong><span>Click the kitchen, the counter, a table or the garden to watch that part of the café.</span></li>
          <li><strong>Never been here?</strong><span>“Guided tour” walks you through the room in six slow stops — use ← and → to step through, Esc to leave.</span></li>
          <li><strong>Work the queue.</strong><span>New orders ring the bell at the corner. Open “Kitchen queue” to accept, cook and finish them.</span></li>
          <li><strong>Two kinds of visitors.</strong><span>Guests order from their table with no sign-in. Staff sign in for the counter console or the kitchen board.</span></li>
        </ul>
        <p className="cafe-help-foot">Nothing here changes a real order unless you are signed in as staff.</p>
      </Modal>
      {selectedTableForAction && <aside ref={tableChoiceRef} tabIndex={-1} className="cafe-table-choice" role="dialog" aria-label={`${selectedTableName} options`}>
        <button type="button" className="cafe-table-choice-close" aria-label="Close table options" onClick={() => setSelectedTableForAction(null)}><X size={16} /></button>
        {/* The room states the same status the landing page and the console count, so a
            guest is never told a taken table is theirs. */}
        <small>
          {selectedTableIsReserved
            ? 'RESERVED SEAT'
            : selectedTable?.status === 'occupied'
              ? 'OCCUPIED TABLE'
              : 'AVAILABLE TABLE'}
        </small>
        <h2>{selectedTableName}</h2>
        <p>
          {selectedTableIsReserved
            ? 'This table is reserved for its seated guests.'
            : 'What would you like to do?'}
        </p>
        <div className={`cafe-table-choice-actions ${selectedTableIsReserved ? 'is-reserved' : ''}`}>
          <button type="button" onClick={() => beginSceneShowcase('table', selectedTableForAction)}><Eye size={16} /><span><strong>{tableShowcaseButton.title}</strong><small>{tableShowcaseButton.detail}</small></span></button>
          {!selectedTableIsReserved && <button type="button" onClick={() => openTable(selectedTableForAction)}><Coffee size={16} /><span><strong>Order food</strong><small>Browse the cafe menu</small></span></button>}
        </div>
      </aside>}
      {sceneFocus && sceneShowcase && <aside className={`cafe-scene-showcase ${sceneFocusStage === 'travelling' ? 'is-travelling' : ''} ${sceneFocus.place === 'table' ? 'is-table-showcase' : ''}`} role="status" aria-live="polite">
        <span className="cafe-scene-showcase-icon"><SceneShowcaseIcon size={18} /></span>
        <div><small>{sceneFocusStage === 'travelling' ? 'Moving through the cafe' : 'Happening in the cafe'}</small><strong>{sceneFocus.place === 'table' ? (focusedTable?.displayName || focusedTable?.tableId || sceneShowcase.title) : sceneShowcase.title}</strong><span>{sceneFocus.place === 'table' ? tableShowcaseCaption : sceneShowcase.caption}</span>{sceneFocusStage === 'focused' && <i className="cafe-scene-showcase-progress" />}</div>
        <button type="button" aria-label="Close animation" onClick={closeSceneShowcase}><X size={16} /></button>
      </aside>}
      {incomingOrder && <aside className="cafe-order-arrival" role="status" aria-live="assertive">
        <span className="cafe-arrival-bell"><BellRing size={19} /></span>
        <div className="cafe-arrival-copy"><small>New order · just arrived</small><strong>{orderName(incomingOrder)}</strong><span>{orderTableLabel(incomingOrder)} · {orderItems(incomingOrder) || 'New table order'}</span></div>
        <button type="button" className="cafe-arrival-open" onClick={() => { setOrderFilter('new'); setStationPopup('pickup'); setIncomingOrder(null); window.clearTimeout(incomingOrderTimer.current); }}>Open board <ArrowRight size={14} /></button>
        <button type="button" className="cafe-arrival-dismiss" aria-label="Dismiss new order notification" onClick={() => { setIncomingOrder(null); window.clearTimeout(incomingOrderTimer.current); }}><X size={16} /></button>
      </aside>}
      {stationPopup && <div className="cafe-popover-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setStationPopup(null); }}>
        <section ref={stationPopupRef} tabIndex={-1} className={`cafe-station-popover ${stationPopup === 'menu' ? 'menu-popover' : 'service-popover'}`} role="dialog" aria-modal="true" aria-labelledby="station-popup-title">
          <header><span className="station-icon kitchen">{stationPopup === 'kitchen' ? <ChefHat size={17} /> : stationPopup === 'menu' ? <Coffee size={17} /> : stationPopup === 'reservation' ? <CalendarDays size={17} /> : <ShoppingBag size={17} />}</span><div><h2 id="station-popup-title">{stationPopup === 'menu' ? 'Order at your table' : stationPopup === 'reservation' ? 'Reserved table' : 'Counter · ticket desk'}</h2></div><button type="button" aria-label="Close café window" onClick={() => setStationPopup(null)}><X size={18} /></button></header>
          {stationPopup === 'menu' ? openingTableMenu ? <div className="cafe-notice is-loading" role="status"><span className="cafe-notice-icon"><Coffee size={19} /></span><div className="cafe-notice-copy"><h3>Opening your table menu…</h3><p>Setting the table for {selectedTableName}.</p></div></div> : tableMenuError ? <CafeNotice icon={Utensils} title="This table can’t open the menu" actionLabel="Pick another table" onAction={() => setStationPopup(null)}>{tableMenuError}</CafeNotice> : menuToken ? <iframe className="cafe-menu-frame" title="Little Window Café table menu" src={`/table/${encodeURIComponent(menuToken)}`} /> : null : stationPopup === 'reservation' ? <CafeNotice icon={CalendarDays} title={`${reservedTable?.displayName || reservedTable?.tableId || 'This table'} is held for a booking`} actionLabel="Pick another table" onAction={() => setStationPopup(null)}>Nobody is seated yet, so this seat is closed to ordering.{reservedTable?.reservation?.startsAt ? ` It is held for ${new Date(reservedTable.reservation.startsAt).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.` : ''}</CafeNotice> : <div className="order-panel-content">
            <div className="order-filter-bar" role="tablist" aria-label="Filter orders by status">
              {[['all', 'All'], ['new', 'At counter'], ['confirmed', 'In kitchen'], ['preparing', 'Cooking'], ['ready', 'Ready']].map(([filter, label]) => <button type="button" role="tab" aria-selected={orderFilter === filter} className={orderFilter === filter ? 'is-active' : ''} onClick={() => setOrderFilter(filter)} key={filter}>{label}<span>{orderCounts[filter]}</span></button>)}
            </div>
            {orderActionError && <CafeNotice compact title="That did not go through" actionLabel="Try again" onAction={() => setOrderActionError('')}>{orderActionError}</CafeNotice>}
            <div className="station-order-list">
              {filteredOrders.length ? filteredOrders.map((order) => <article className={`station-order-card ${order.preparationStatus === 'preparing' ? 'is-cooking' : ''} ${order.preparationStatus === 'ready' ? 'is-ready' : ''}`} key={order._id}>
                <div className="station-order-meta"><strong>{orderName(order)}{orderTableLabel(order) ? ` · ${orderTableLabel(order)}` : ''}</strong><span>{orderStageLabel(order)}</span></div>
                <p>{orderItems(order) || 'Freshly prepared café order'}</p>
                {order.preparationStatus === 'new' && <button type="button" disabled={updatingOrder === order._id || pendingOrders.includes(order._id)} onClick={() => confirmToKitchen(order)}>{updatingOrder === order._id ? 'Sending…' : 'Confirm to kitchen'}</button>}
                {order.preparationStatus === 'confirmed' && <><small className="guest-pickup-note">Confirmed by the counter · sent to the kitchen for {orderTableLabel(order)}</small><button type="button" disabled={updatingOrder === order._id || pendingOrders.includes(order._id)} onClick={() => startPreparation(order)}>{updatingOrder === order._id ? 'Starting…' : 'Start cooking'}</button></>}
                {order.preparationStatus === 'preparing' && <><small className="guest-pickup-note">{getPreparationAction(order)} · food is being prepared</small><div className="cooking-progress" aria-label="Food preparation in progress"><i style={{ width: `${Math.min(100, Math.max(3, ((now - (Date.parse(order.preparingAt) || now)) / getPreparationTime(order)) * 100))}%` }} /></div></>}
                {order.preparationStatus === 'ready' && <small className="guest-pickup-note">Placed on the counter · {orderTableLabel(order)} will collect it</small>}
              </article>) : <div className="station-empty"><span>✓</span><strong>{orderFilter === 'all' ? 'All caught up' : `No ${orderFilter === 'new' ? 'new' : orderFilter} orders`}</strong><small>Paid table orders wait here until you confirm them for the kitchen.</small></div>}
            </div>
          </div>}
        </section>
      </div>}
      {kitchenFocusOrder && kitchenCameraMode.startsWith('travelling-') && <aside className={'kitchen-focus-transition ' + (kitchenCameraMode === 'travelling-to-counter' ? 'is-counter-trip' : '')} role="status" aria-live="polite">
        <span className="kitchen-focus-transition-icon"><ChefHat size={18} /></span>
        <div><small>{kitchenCameraMode === 'travelling-to-counter' ? 'Plating complete · moving to the pass' : 'Ticket accepted · kitchen camera moving'}</small><strong>{kitchenCameraMode === 'travelling-to-counter' ? 'Following the dish to pickup.' : 'Heading into the kitchen.'}</strong><span>{orderName(kitchenViewOrder)} · {mainKitchenItem.name || 'Your order'}</span><i className="kitchen-focus-travel-bar" /></div>
        <button type="button" onClick={() => { setKitchenFocusOrder(null); setKitchenCameraMode('returning'); }} aria-label="Cancel kitchen camera view"><X size={16} /></button>
      </aside>}
      {kitchenFocusOrder && (kitchenCameraMode === 'kitchen' || kitchenCameraMode === 'counter') && <aside className={'kitchen-focus-hud ' + (kitchenCameraMode === 'counter' ? 'is-ready' : '')} aria-live="polite">
        <header><span><ChefHat size={16} /></span><div><small>{kitchenCameraMode === 'counter' ? 'PICKUP COUNTER · READY' : 'BACK KITCHEN · LIVE VIEW'}</small><strong>{orderName(kitchenViewOrder)} · {orderTableLabel(kitchenViewOrder)}</strong></div><button type="button" onClick={() => { setKitchenFocusOrder(null); setKitchenCameraMode('returning'); }} aria-label="Return to full café view"><X size={16} /></button></header>
        <div className={'kitchen-focus-food ' + (kitchenFoodImage ? 'has-photo ' : '') + (kitchenCameraMode === 'counter' ? 'is-plated' : 'is-cooking')} style={{ backgroundImage: kitchenFoodImage ? `url("${kitchenFoodImage}")` : undefined, backgroundPosition: kitchenFoodImage ? 'center' : getFoodSheetPosition(mainKitchenItem) }} role="img" aria-label={`${mainKitchenItem.name || 'Ordered dish'} ${kitchenCameraMode === 'counter' ? 'plated and ready' : 'cooking in the back kitchen'}`}>
          {kitchenCameraMode === 'counter' ? <div className="kitchen-focus-ready-plate"><span /><i /><b>READY</b></div> : <div className={'kitchen-pov-action-art is-' + kitchenVisualType} aria-hidden="true"><span className="kitchen-steam"><i /><i /><i /></span><span className="kitchen-pan"><i /><b /><b /><b /></span><span className="kitchen-cup"><i /><b /></span><span className="kitchen-oven-tray"><i /><i /><i /></span><span className="kitchen-flame" /></div>}
          <span className="kitchen-focus-live"><i />{kitchenCameraMode === 'counter' ? 'ON THE COUNTER' : getPreparationAction(kitchenViewOrder)}</span>
        </div>
        <div className="kitchen-focus-details"><div><small>{mainKitchenItem.quantity || 1}× ORDERED DISH</small><strong>{mainKitchenItem.name || 'Fresh café order'}</strong>{(kitchenViewOrder.items || []).length > 1 && <span>+ {(kitchenViewOrder.items || []).length - 1} more items</span>}</div><span className="kitchen-focus-stage-icon">{kitchenCameraMode === 'counter' ? <BellRing size={17} /> : <Flame size={17} />}</span></div>
        <div className="kitchen-focus-progress"><span><i style={{ width: `${kitchenCameraMode === 'counter' ? 100 : kitchenProgress}%` }} /></span><small>{kitchenCameraMode === 'counter' ? `${orderTableLabel(kitchenViewOrder)} can collect from the counter.` : `Cooking fresh · ${Math.round(kitchenProgress)}% complete`}</small></div>
      </aside>}
    </main>
  );
};

export default CafePage;
