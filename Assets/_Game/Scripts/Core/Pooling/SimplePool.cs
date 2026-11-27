using System;
using System.Collections.Generic;

namespace Hearthroot.Core.Pooling
{
    /// <summary>
    /// Lightweight object pool. Factory must never return null.
    /// </summary>
    public sealed class SimplePool<T> where T : class
    {
        private readonly Stack<T> _available;
        private readonly Func<T> _factory;
        private readonly Action<T> _onGet;
        private readonly Action<T> _onRelease;
        private readonly int _maxSize;

        public int CountInactive => _available.Count;

        public SimplePool(Func<T> factory, int maxSize = 32, Action<T> onGet = null, Action<T> onRelease = null)
        {
            _factory = factory ?? throw new ArgumentNullException(nameof(factory));
            _maxSize = Math.Max(1, maxSize);
            _onGet = onGet;
            _onRelease = onRelease;
            _available = new Stack<T>(_maxSize);
        }

        public T Get()
        {
            T item = _available.Count > 0 ? _available.Pop() : _factory();
            if (item == null)
                throw new InvalidOperationException("SimplePool factory returned null.");

            _onGet?.Invoke(item);
            return item;
        }

        public void Release(T item)
        {
            if (item == null)
                return;

            _onRelease?.Invoke(item);
            if (_available.Count < _maxSize)
                _available.Push(item);
        }

        public void Clear()
        {
            _available.Clear();
        }

        public void Prewarm(int count)
        {
            int target = Math.Min(_maxSize, Math.Max(0, count));
            while (_available.Count < target)
            {
                T item = _factory();
                if (item == null)
                    throw new InvalidOperationException("SimplePool factory returned null.");
                _available.Push(item);
            }
        }
    }
}
